import React, { createContext, useContext, useMemo, useReducer } from 'react';
import type {
  AbmConfig,
  ActiveTab,
  ApiTraceEvent,
  ArchitectureMode,
  CapiSimulationInput,
  CapiSimulationResult,
  CompetitorAd,
  OrganicPost,
  StageMetrics,
  TargetAccount,
  WastedSpendReport,
} from '../lib/types';
import {
  CAPI_PRESETS,
  INITIAL_ABM_CONFIG,
  INITIAL_COMPETITOR_ADS,
  INITIAL_ORGANIC_POSTS,
  INITIAL_TARGET_ACCOUNTS,
  createInitialTraceEvents,
} from '../lib/mockData';
import {
  applyCrmClosure,
  applyEngagementIncrement,
  applyLeadGenFormSubmission,
  calculateStageMetrics,
  calculateWastedSpend,
  flushManualCsvSync,
} from '../lib/engine/abmEngine';
import { evaluateCapiSimulation } from '../lib/engine/capiEngine';
import { createTraceEvent, evaluateDevTierWriteGuard } from '../lib/engine/traceLogger';
import { LINKEDIN_CONSTANTS, STAGE_METADATA } from '../lib/engine/constants';
import {
  INDUSTRY_BENCHMARK_PRESETS,
  INITIAL_ROI_INPUT,
  ROI_PRESET_SCENARIOS,
  calculateRoiAndDemandFlow,
  type RoiSavingsBreakdown,
  type RoiSimulatorInput,
} from '../lib/engine/roiEngine';

interface SimulationState {
  activeTab: ActiveTab;
  activeIndustryId: string | null;
  abmConfig: AbmConfig;
  accounts: TargetAccount[];
  roiInput: RoiSimulatorInput;
  activeRoiPresetId: string | null;
  capiInput: CapiSimulationInput;
  activePresetId: string | null;
  organicThreshold: number;
  organicPosts: OrganicPost[];
  competitorAds: CompetitorAd[];
  traceEvents: ApiTraceEvent[];
  activeWriteAccounts: number;
}

type SimulationAction =
  | { type: 'SET_TAB'; tab: ActiveTab }
  | { type: 'SELECT_INDUSTRY_BENCHMARK'; industryId: string }
  | { type: 'SET_ABM_MODE'; mode: ArchitectureMode }
  | { type: 'UPDATE_ABM_CONFIG'; patch: Partial<AbmConfig> }
  | { type: 'UPDATE_TIER_COUNT'; tier: 'TIER_1' | 'TIER_2' | 'TIER_3'; count: number }
  | { type: 'UPDATE_ROI_INPUT'; patch: Partial<RoiSimulatorInput> }
  | { type: 'SELECT_ROI_PRESET'; presetId: string }
  | { type: 'INCREMENT_ENGAGEMENT'; accountId: string }
  | { type: 'SUBMIT_LEAD_FORM'; accountId: string }
  | { type: 'MARK_CRM_STAGE'; accountId: string; stage: 'CLOSED_WON' | 'DISQUALIFIED' }
  | { type: 'RUN_MANUAL_CSV_SYNC' }
  | { type: 'RESET_ABM' }
  | { type: 'UPDATE_CAPI_INPUT'; patch: Partial<CapiSimulationInput> }
  | { type: 'SELECT_CAPI_PRESET'; presetId: string }
  | { type: 'DISPATCH_CAPI_EVENT' }
  | { type: 'SET_ORGANIC_THRESHOLD'; threshold: number }
  | { type: 'PROMOTE_ORGANIC_POST'; postId: string }
  | { type: 'DEPLOY_COUNTER_PLAY'; adId: string }
  | { type: 'SET_WRITE_ACCOUNTS'; count: number }
  | { type: 'CLEAR_TRACE_LOG' };

function createInitialState(): SimulationState {
  const defaultIndustry = INDUSTRY_BENCHMARK_PRESETS[0];
  return {
    activeTab: 'roi',
    activeIndustryId: defaultIndustry.id,
    abmConfig: {
      ...defaultIndustry.abmConfig,
      tierCounts: { ...defaultIndustry.abmConfig.tierCounts },
    },
    accounts: INITIAL_TARGET_ACCOUNTS.map((a) => ({ ...a })),
    roiInput: { ...defaultIndustry.roiInput },
    activeRoiPresetId: null,
    capiInput: {
      ...CAPI_PRESETS[0].input,
      daysSinceTouchpoint: defaultIndustry.roiInput.salesCycleDays,
      uploadLagDays: defaultIndustry.roiInput.crmSyncLagDays,
      crmCachedLiFatId: defaultIndustry.roiInput.crmCachedClickId,
      hasLeadUrn: defaultIndustry.roiInput.useLeadGenFormUrn,
      hasPersonalEmail: defaultIndustry.roiInput.includePersonalEmailHash,
      conversionValue: defaultIndustry.roiInput.avgDealAcv,
    },
    activePresetId: null,
    organicThreshold: defaultIndustry.organicThreshold,
    organicPosts: INITIAL_ORGANIC_POSTS.map((p) => ({ ...p })),
    competitorAds: INITIAL_COMPETITOR_ADS.map((c) => ({ ...c })),
    traceEvents: createInitialTraceEvents(),
    activeWriteAccounts: 3,
  };
}

function appendTrace(events: ApiTraceEvent[], next: ApiTraceEvent): ApiTraceEvent[] {
  return [next, ...events].slice(0, 150);
}

function simulationReducer(
  state: SimulationState,
  action: SimulationAction
): SimulationState {
  const devGuard = evaluateDevTierWriteGuard(state.activeWriteAccounts);

  switch (action.type) {
    case 'SET_TAB':
      return { ...state, activeTab: action.tab };

    case 'SELECT_INDUSTRY_BENCHMARK': {
      const benchmark = INDUSTRY_BENCHMARK_PRESETS.find(
        (b) => b.id === action.industryId
      );
      if (!benchmark) return state;

      return {
        ...state,
        activeIndustryId: benchmark.id,
        activeRoiPresetId: null,
        activePresetId: null,
        roiInput: { ...benchmark.roiInput },
        abmConfig: {
          ...benchmark.abmConfig,
          tierCounts: { ...benchmark.abmConfig.tierCounts },
        },
        capiInput: {
          ...state.capiInput,
          daysSinceTouchpoint: benchmark.roiInput.salesCycleDays,
          uploadLagDays: benchmark.roiInput.crmSyncLagDays,
          hasLiFatId: true,
          crmCachedLiFatId: benchmark.roiInput.crmCachedClickId,
          hasLeadUrn: benchmark.roiInput.useLeadGenFormUrn,
          hasPersonalEmail: benchmark.roiInput.includePersonalEmailHash,
          conversionValue: benchmark.roiInput.avgDealAcv,
        },
        organicThreshold: benchmark.organicThreshold,
      };
    }

    case 'SET_ABM_MODE': {
      const nextConfig: AbmConfig = { ...state.abmConfig, mode: action.mode };
      const trace = createTraceEvent({
        apiProduct: 'MATCHED_AUDIENCES',
        method: 'PUT',
        endpoint: '/rest/dmpSegments/orchestrationMode',
        policyStatus: 'PASS',
        httpStatus: 200,
        summary:
          action.mode === 'API_NATIVE'
            ? 'Switched to API-Native Real-Time State Machine (streaming DMP mutations enabled).'
            : 'Switched to Manual Agency Workflow (weekly CSV batch uploads, 7-day exclusion lag).',
        payload: {
          mode: action.mode,
          streamingDmpEnabled: action.mode === 'API_NATIVE',
          manualCsvCycleDays: action.mode === 'MANUAL_AGENCY' ? 7 : 0,
        },
      });
      return {
        ...state,
        abmConfig: nextConfig,
        roiInput: {
          ...state.roiInput,
          apiStreamingSuppression: action.mode === 'API_NATIVE',
          crmCachedClickId: action.mode === 'API_NATIVE' ? true : state.roiInput.crmCachedClickId,
          crmSyncLagDays: action.mode === 'API_NATIVE' ? Math.min(1, state.roiInput.crmSyncLagDays) : Math.max(7, state.roiInput.crmSyncLagDays),
        },
        traceEvents: appendTrace(state.traceEvents, trace),
      };
    }

    case 'UPDATE_ABM_CONFIG':
      return {
        ...state,
        abmConfig: { ...state.abmConfig, ...action.patch },
      };

    case 'UPDATE_TIER_COUNT':
      return {
        ...state,
        abmConfig: {
          ...state.abmConfig,
          tierCounts: {
            ...state.abmConfig.tierCounts,
            [action.tier]: Math.max(0, Math.min(200, action.count)),
          },
        },
      };

    case 'UPDATE_ROI_INPUT': {
      const nextRoi = { ...state.roiInput, ...action.patch };
      const nextAbmConfig: AbmConfig = {
        ...state.abmConfig,
        monthlyBudget: nextRoi.monthlyAdSpend,
        mode: nextRoi.apiStreamingSuppression ? 'API_NATIVE' : 'MANUAL_AGENCY',
      };
      return {
        ...state,
        activeIndustryId: null,
        activeRoiPresetId: null,
        roiInput: nextRoi,
        abmConfig: nextAbmConfig,
      };
    }

    case 'SELECT_ROI_PRESET': {
      const preset = ROI_PRESET_SCENARIOS.find((p) => p.id === action.presetId);
      if (!preset) return state;
      const nextRoi = { ...state.roiInput, ...preset.patch };
      const nextAbmConfig: AbmConfig = {
        ...state.abmConfig,
        mode: preset.mode,
        monthlyBudget: nextRoi.monthlyAdSpend,
      };
      const trace = createTraceEvent({
        apiProduct: 'ADVERTISING',
        method: 'POST',
        endpoint: '/rest/adAnalytics/roiProjection',
        policyStatus: nextRoi.crmSyncLagDays > 90 ? 'BLOCKED' : 'PASS',
        httpStatus: nextRoi.crmSyncLagDays > 90 ? 400 : 200,
        summary: `Loaded ROI scenario "${preset.label}" ($${nextRoi.monthlyAdSpend.toLocaleString()}/mo spend, ${nextRoi.salesCycleDays}d sales cycle, ${nextRoi.crmSyncLagDays}d sync lag).`,
        payload: {
          scenario: preset.id,
          mode: preset.mode,
          monthlyAdSpend: nextRoi.monthlyAdSpend,
          avgDealAcv: nextRoi.avgDealAcv,
          salesCycleDays: nextRoi.salesCycleDays,
          crmSyncLagDays: nextRoi.crmSyncLagDays,
        },
      });
      return {
        ...state,
        activeIndustryId: null,
        activeRoiPresetId: preset.id,
        roiInput: nextRoi,
        abmConfig: nextAbmConfig,
        capiInput: {
          ...state.capiInput,
          daysSinceTouchpoint: nextRoi.salesCycleDays,
          uploadLagDays: nextRoi.crmSyncLagDays,
          hasLiFatId: true,
          crmCachedLiFatId: nextRoi.crmCachedClickId,
          hasLeadUrn: nextRoi.useLeadGenFormUrn,
          hasPersonalEmail: nextRoi.includePersonalEmailHash,
          conversionValue: nextRoi.avgDealAcv,
        },
        traceEvents: appendTrace(state.traceEvents, trace),
      };
    }

    case 'INCREMENT_ENGAGEMENT': {
      const target = state.accounts.find((a) => a.id === action.accountId);
      if (!target) return state;

      const mutation = applyEngagementIncrement(target, state.abmConfig);
      const updatedAccounts = state.accounts.map((a) =>
        a.id === action.accountId ? mutation.updatedAccount : a
      );

      let trace: ApiTraceEvent;
      if (mutation.transitioned) {
        trace = createTraceEvent({
          apiProduct: 'MATCHED_AUDIENCES',
          method: 'POST',
          endpoint: `/rest/dmpSegments/${STAGE_METADATA.ENGAGED.segmentUrn}/companies`,
          policyStatus: devGuard.allowed ? 'PASS' : 'BLOCKED',
          httpStatus: devGuard.allowed ? 202 : 403,
          summary: devGuard.allowed
            ? mutation.actionSummary
            : `${devGuard.message} (${target.name} promotion halted).`,
          payload: {
            accountName: target.name,
            domain: target.domain,
            pivotSource: 'MEMBER_COMPANY',
            engagements30d: mutation.updatedAccount.engagements30d,
            threshold: state.abmConfig.engagementThreshold,
            transition: `${mutation.previousState} -> ENGAGED`,
            devTierWriteAccounts: state.activeWriteAccounts,
          },
        });
      } else {
        trace = createTraceEvent({
          apiProduct: 'ADVERTISING',
          method: 'GET',
          endpoint: '/rest/adAnalytics?q=analytics&pivot=MEMBER_COMPANY',
          policyStatus: mutation.queuedForManualCsv ? 'BLOCKED' : 'PASS',
          httpStatus: 200,
          summary: mutation.actionSummary,
          payload: {
            accountName: target.name,
            engagements30d: mutation.updatedAccount.engagements30d,
            threshold: state.abmConfig.engagementThreshold,
            mode: state.abmConfig.mode,
            queuedForWeeklyCsv: mutation.queuedForManualCsv,
          },
        });
      }

      return {
        ...state,
        accounts: updatedAccounts,
        traceEvents: appendTrace(state.traceEvents, trace),
      };
    }

    case 'SUBMIT_LEAD_FORM': {
      const target = state.accounts.find((a) => a.id === action.accountId);
      if (!target) return state;

      const mutation = applyLeadGenFormSubmission(target, state.abmConfig);
      const updatedAccounts = state.accounts.map((a) =>
        a.id === action.accountId ? mutation.updatedAccount : a
      );

      const trace = createTraceEvent({
        apiProduct: 'LEAD_SYNC',
        method: 'POST',
        endpoint: '/rest/leadFormResponses/webhook',
        policyStatus: mutation.queuedForManualCsv || !devGuard.allowed ? 'BLOCKED' : 'PASS',
        httpStatus: !devGuard.allowed ? 403 : 201,
        summary: devGuard.allowed
          ? mutation.actionSummary
          : `${devGuard.message} (Lead Sync promotion queued).`,
        payload: {
          leadGenFormResponseUrn: `urn:li:fs_leadGenFormResponse:${Math.floor(1000000000 + Math.random() * 899999999)}`,
          accountName: target.name,
          domain: target.domain,
          capturedIdentifiers: ['LEAD_GEN_FORM_RESPONSE_URN', 'LINKEDIN_FIRST_PARTY_ADS_TRACKING_UUID'],
          transition: mutation.queuedForManualCsv
            ? `${mutation.previousState} (Pending CSV -> IN_PIPELINE)`
            : `${mutation.previousState} -> IN_PIPELINE`,
        },
      });

      return {
        ...state,
        accounts: updatedAccounts,
        traceEvents: appendTrace(state.traceEvents, trace),
      };
    }

    case 'MARK_CRM_STAGE': {
      const target = state.accounts.find((a) => a.id === action.accountId);
      if (!target) return state;

      const mutation = applyCrmClosure(target, action.stage, state.abmConfig);
      const updatedAccounts = state.accounts.map((a) =>
        a.id === action.accountId ? mutation.updatedAccount : a
      );

      const trace = createTraceEvent({
        apiProduct: 'MATCHED_AUDIENCES',
        method: state.abmConfig.mode === 'API_NATIVE' ? 'DELETE' : 'POST',
        endpoint:
          state.abmConfig.mode === 'API_NATIVE'
            ? `/rest/dmpSegments/${STAGE_METADATA.SUPPRESSED.segmentUrn}/exclusions`
            : '/manual/weekly-csv-suppression-queue',
        policyStatus:
          state.abmConfig.mode === 'MANUAL_AGENCY' || !devGuard.allowed
            ? 'BLOCKED'
            : 'PASS',
        httpStatus: !devGuard.allowed ? 403 : state.abmConfig.mode === 'API_NATIVE' ? 202 : 202,
        summary: devGuard.allowed
          ? mutation.actionSummary
          : `${devGuard.message} (Suppression skipped).`,
        payload: {
          accountName: target.name,
          crmStage: action.stage,
          dealValueUsd: target.dealValue,
          evictionMode: state.abmConfig.mode,
          immediateExclusionApplied: state.abmConfig.mode === 'API_NATIVE' && devGuard.allowed,
        },
      });

      return {
        ...state,
        accounts: updatedAccounts,
        traceEvents: appendTrace(state.traceEvents, trace),
      };
    }

    case 'RUN_MANUAL_CSV_SYNC': {
      const { updatedAccounts, syncedCount } = flushManualCsvSync(state.accounts);
      const trace = createTraceEvent({
        apiProduct: 'MATCHED_AUDIENCES',
        method: 'POST',
        endpoint: '/rest/dmpSegments/batchCsvUpload',
        policyStatus: 'PASS',
        httpStatus: 202,
        summary:
          syncedCount > 0
            ? `Weekly manual CSV batch processed: synced ${syncedCount} queued account stage transition${syncedCount > 1 ? 's' : ''}.`
            : 'Weekly manual CSV batch executed: 0 pending account transitions in queue.',
        payload: {
          batchType: 'WEEKLY_MANUAL_CSV',
          accountsUpdated: syncedCount,
          processingSlaHours: 48,
        },
      });
      return {
        ...state,
        accounts: updatedAccounts,
        traceEvents: appendTrace(state.traceEvents, trace),
      };
    }

    case 'RESET_ABM': {
      const defaultIndustry = INDUSTRY_BENCHMARK_PRESETS[0];
      return {
        ...state,
        activeIndustryId: defaultIndustry.id,
        activeRoiPresetId: null,
        abmConfig: {
          ...defaultIndustry.abmConfig,
          tierCounts: { ...defaultIndustry.abmConfig.tierCounts },
        },
        accounts: INITIAL_TARGET_ACCOUNTS.map((a) => ({ ...a })),
        roiInput: { ...defaultIndustry.roiInput },
        organicThreshold: defaultIndustry.organicThreshold,
      };
    }

    case 'UPDATE_CAPI_INPUT':
      return {
        ...state,
        activePresetId: null,
        capiInput: { ...state.capiInput, ...action.patch },
      };

    case 'SELECT_CAPI_PRESET': {
      const preset = CAPI_PRESETS.find((p) => p.id === action.presetId);
      if (!preset) return state;
      const result = evaluateCapiSimulation(preset.input);
      const trace = createTraceEvent({
        apiProduct: 'CAPI',
        method: 'POST',
        endpoint: '/rest/conversionEvents',
        policyStatus:
          result.status === 'ATTRIBUTED' ||
          result.status === 'DEDUPLICATED_BY_INSIGHT_TAG'
            ? 'PASS'
            : 'BLOCKED',
        httpStatus: result.httpStatus,
        summary: `Preset "${preset.shortLabel}" evaluated: ${result.status} (Match ~${result.estimatedMatchProbability}%, Health ${result.signalHealthScore}/100).`,
        payload: result.generatedPayload as unknown as Record<string, unknown>,
      });
      return {
        ...state,
        activePresetId: preset.id,
        capiInput: { ...preset.input },
        traceEvents: appendTrace(state.traceEvents, trace),
      };
    }

    case 'DISPATCH_CAPI_EVENT': {
      const result = evaluateCapiSimulation(state.capiInput);
      const trace = createTraceEvent({
        apiProduct: 'CAPI',
        method: 'POST',
        endpoint: '/rest/conversionEvents',
        policyStatus:
          result.status === 'ATTRIBUTED' ||
          result.status === 'DEDUPLICATED_BY_INSIGHT_TAG'
            ? 'PASS'
            : 'BLOCKED',
        httpStatus: result.httpStatus,
        summary: `Dispatched ${state.capiInput.conversionType} on Day ${state.capiInput.daysSinceTouchpoint} (Lag ${state.capiInput.uploadLagDays}d) -> ${result.status}.`,
        payload: {
          verdict: result.status,
          estimatedMatchProbability: result.estimatedMatchProbability,
          signalHealthScore: result.signalHealthScore,
          requestBody: result.generatedPayload,
        },
      });
      return {
        ...state,
        traceEvents: appendTrace(state.traceEvents, trace),
      };
    }

    case 'SET_ORGANIC_THRESHOLD':
      return { ...state, organicThreshold: action.threshold };

    case 'PROMOTE_ORGANIC_POST': {
      const post = state.organicPosts.find((p) => p.id === action.postId);
      if (!post) return state;

      const campaignUrn = `urn:li:sponsoredCampaign:8841${post.id.replace('post_', '0')}`;
      const updatedPosts = state.organicPosts.map((p) =>
        p.id === action.postId
          ? { ...p, promoted: true, sponsoredCampaignUrn: campaignUrn }
          : p
      );

      const trace = createTraceEvent({
        apiProduct: 'COMMUNITY',
        method: 'POST',
        endpoint: '/rest/adCreatives?action=sponsorOrganicPost',
        policyStatus: devGuard.allowed ? 'PASS' : 'BLOCKED',
        httpStatus: devGuard.allowed ? 201 : 403,
        summary: devGuard.allowed
          ? `Promoted "${post.headline.slice(0, 48)}..." (${post.engagementRate.toFixed(2)}% ER) to Thought Leader Ad.`
          : `${devGuard.message} (Thought Leader Ad sponsorship halted).`,
        payload: {
          sourceUgcPostUrn: post.urn,
          author: post.author,
          engagementRatePct: post.engagementRate,
          thresholdPct: state.organicThreshold,
          targetCampaignUrn: campaignUrn,
          adFormat: 'THOUGHT_LEADER_AD',
          intendedStatus: 'ACTIVE',
        },
      });

      return {
        ...state,
        organicPosts: devGuard.allowed ? updatedPosts : state.organicPosts,
        traceEvents: appendTrace(state.traceEvents, trace),
      };
    }

    case 'DEPLOY_COUNTER_PLAY': {
      const ad = state.competitorAds.find((a) => a.id === action.adId);
      if (!ad) return state;

      const updatedAds = state.competitorAds.map((a) =>
        a.id === action.adId ? { ...a, counterDeployed: true } : a
      );

      const trace = createTraceEvent({
        apiProduct: 'AD_LIBRARY',
        method: 'POST',
        endpoint: '/rest/adCreatives/counterCampaignDraft',
        policyStatus: devGuard.allowed ? 'PASS' : 'BLOCKED',
        httpStatus: devGuard.allowed ? 201 : 403,
        summary: devGuard.allowed
          ? `Counter-creative queued against ${ad.competitor} (${ad.daysActive}d active ${ad.format}) targeting ${ad.targetFunnelStage} segment.`
          : `${devGuard.message} (Counter-campaign draft blocked).`,
        payload: {
          competitor: ad.competitor,
          sourceAdLibraryId: ad.adLibraryId,
          competitorDaysActive: ad.daysActive,
          targetSegmentUrn: STAGE_METADATA[ad.targetFunnelStage].segmentUrn,
          counterPlayStrategy: ad.counterPlayIdea,
        },
      });

      return {
        ...state,
        competitorAds: devGuard.allowed ? updatedAds : state.competitorAds,
        traceEvents: appendTrace(state.traceEvents, trace),
      };
    }

    case 'SET_WRITE_ACCOUNTS': {
      const count = Math.max(1, Math.min(10, action.count));
      const guard = evaluateDevTierWriteGuard(count);
      const trace = createTraceEvent({
        apiProduct: 'ADVERTISING',
        method: 'GET',
        endpoint: '/rest/adAccounts?q=search&tier=DEVELOPMENT',
        policyStatus: guard.allowed ? 'PASS' : 'BLOCKED',
        httpStatus: guard.allowed ? 200 : 403,
        summary: guard.message,
        payload: {
          activeWriteAccounts: count,
          devTierLimit: LINKEDIN_CONSTANTS.DEV_TIER_WRITE_ACCOUNT_LIMIT,
          dryRunEnforced: true,
        },
      });
      return {
        ...state,
        activeWriteAccounts: count,
        traceEvents: appendTrace(state.traceEvents, trace),
      };
    }

    case 'CLEAR_TRACE_LOG':
      return { ...state, traceEvents: [] };

    default:
      return state;
  }
}

interface SimulationContextValue {
  state: SimulationState;
  dispatch: React.Dispatch<SimulationAction>;
  stageMetrics: StageMetrics[];
  wastedSpend: WastedSpendReport;
  roiSavings: RoiSavingsBreakdown;
  capiResult: CapiSimulationResult;
  exportScenarioJson: () => void;
}

const SimulationContext = createContext<SimulationContextValue | null>(null);

export function SimulationProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(simulationReducer, undefined, createInitialState);

  const stageMetrics = useMemo(
    () => calculateStageMetrics(state.accounts, state.abmConfig),
    [state.accounts, state.abmConfig]
  );

  const wastedSpend = useMemo(
    () => calculateWastedSpend(state.accounts, stageMetrics, state.abmConfig),
    [state.accounts, stageMetrics, state.abmConfig]
  );

  const roiSavings = useMemo(
    () => calculateRoiAndDemandFlow(state.roiInput, state.abmConfig, stageMetrics),
    [state.roiInput, state.abmConfig, stageMetrics]
  );

  const capiResult = useMemo(
    () => evaluateCapiSimulation(state.capiInput),
    [state.capiInput]
  );

  const exportScenarioJson = () => {
    const snapshot = {
      exportedAt: new Date().toISOString(),
      platformConstants: LINKEDIN_CONSTANTS,
      roiAndSavingsModel: {
        input: state.roiInput,
        breakdown: roiSavings,
      },
      abmSimulation: {
        config: state.abmConfig,
        stageMetrics,
        wastedSpend,
        flagshipAccounts: state.accounts,
      },
      capiSimulation: {
        input: state.capiInput,
        result: capiResult,
      },
      organicAndCompetitor: {
        engagementThresholdPct: state.organicThreshold,
        promotedPostIds: state.organicPosts.filter((p) => p.promoted).map((p) => p.id),
        deployedCounterIds: state.competitorAds
          .filter((a) => a.counterDeployed)
          .map((a) => a.id),
      },
      executionTrace: state.traceEvents,
    };

    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `linkedin-abm-capi-scenario-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const value = useMemo<SimulationContextValue>(
    () => ({
      state,
      dispatch,
      stageMetrics,
      wastedSpend,
      roiSavings,
      capiResult,
      exportScenarioJson,
    }),
    [state, stageMetrics, wastedSpend, roiSavings, capiResult]
  );

  return (
    <SimulationContext.Provider value={value}>{children}</SimulationContext.Provider>
  );
}

export function useSimulation(): SimulationContextValue {
  const ctx = useContext(SimulationContext);
  if (!ctx) {
    throw new Error('useSimulation must be used inside SimulationProvider');
  }
  return ctx;
}
