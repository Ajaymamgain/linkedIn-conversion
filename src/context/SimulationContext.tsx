import React, { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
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
import { formatStrategySummary } from '../lib/strategyBrief';
import { createTraceEvent, evaluateDevTierWriteGuard } from '../lib/engine/traceLogger';
import { OPENING_DMP_SEGMENT_COUNT, planAccessCall, type AccessCallId } from '../lib/engine/apiAccess';
import {
  LINKEDIN_CONSTANTS,
  STAGE_METADATA,
  adLibrarySearchPath,
  clampPostClickWindow,
  companySegmentPath,
  creativesCollectionPath,
  leadFormResponsesPath,
  memberCompanyAnalyticsPath,
} from '../lib/engine/constants';
import {
  INDUSTRY_BENCHMARK_PRESETS,
  INITIAL_ROI_INPUT,
  ROI_PRESET_SCENARIOS,
  calculateRoiAndDemandFlow,
  type RoiSavingsBreakdown,
  type RoiSimulatorInput,
} from '../lib/engine/roiEngine';
import {
  applyAgentMove,
  challengeSetup,
  defaultProspect,
  personalize,
  profileFromShare,
  readPlayParam,
  type AgentMoveId,
  type ChallengeId,
  type PlayShare,
  type ProspectProfile,
} from '../lib/playground';
import { DEFAULT_SPEND_KNOBS, sanitizeSpendKnobs, type SpendKnobs } from '../lib/spendChain';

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
  testAdAccountsCreated: number;
  dmpSegmentCount: number;
  prospect: ProspectProfile;
  challengeId: ChallengeId | null;
  spendKnobs: SpendKnobs;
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
  | { type: 'CLEAR_TRACE_LOG' }
  | { type: 'RUN_ACCESS_CALL'; callId: AccessCallId }
  | { type: 'APPLY_PROSPECT'; profile: ProspectProfile }
  | { type: 'START_CHALLENGE'; challengeId: ChallengeId }
  | { type: 'SET_CHALLENGE'; challengeId: ChallengeId | null }
  | { type: 'APPLY_SHARE'; share: PlayShare }
  | { type: 'APPLY_AGENT_MOVE'; moveId: AgentMoveId }
  | { type: 'UPDATE_SPEND_KNOBS'; patch: Partial<SpendKnobs> };

function createInitialState(): SimulationState {
  const defaultIndustry = INDUSTRY_BENCHMARK_PRESETS[0];
  const prospect = defaultProspect();
  return {
    activeTab: 'plan',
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
    testAdAccountsCreated: 0,
    dmpSegmentCount: OPENING_DMP_SEGMENT_COUNT,
    prospect,
    challengeId: null,
    spendKnobs: { ...DEFAULT_SPEND_KNOBS },
  };
}

function appendTrace(events: ApiTraceEvent[], next: ApiTraceEvent): ApiTraceEvent[] {
  return [next, ...events].slice(0, 150);
}

function devTierBlocksWrite(
  state: SimulationState,
  devGuard: ReturnType<typeof evaluateDevTierWriteGuard>,
  trace: Omit<Parameters<typeof createTraceEvent>[0], 'policyStatus' | 'httpStatus' | 'summary'> & {
    summary: string;
  }
): SimulationState | null {
  if (devGuard.allowed) return null;
  return {
    ...state,
    traceEvents: appendTrace(
      state.traceEvents,
      createTraceEvent({
        ...trace,
        policyStatus: 'BLOCKED',
        httpStatus: 403,
        summary: `${devGuard.message} Write not applied.`,
        response: {
          status: 403,
          message: devGuard.message,
          note: 'LinkedIn does not publish a specific error code for exceeding the Development edit list. This dry run returns 403 and leaves local state unchanged.',
        },
      })
    ),
  };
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
        apiProduct: 'SIMULATOR',
        method: 'GET',
        endpoint: '(no LinkedIn request)',
        policyStatus: 'PASS',
        httpStatus: 200,
        summary:
          action.mode === 'API_NATIVE'
            ? 'Simulator mode: audience edits skip the weekly wait. LinkedIn can still take up to 48 hours for the first match, and up to 24 hours for a later change.'
            : 'Simulator mode: audience edits wait for a weekly list upload. LinkedIn has no weekly-CSV API; the upload is modeled as POST /dmpSegments/{id}/companies.',
        payload: {
          mode: action.mode,
          note: 'This control is local. It does not call LinkedIn.',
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
        capiInput: {
          ...state.capiInput,
          uploadLagDays:
            action.mode === 'API_NATIVE'
              ? Math.min(1, state.capiInput.uploadLagDays)
              : Math.max(7, state.capiInput.uploadLagDays),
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
        apiProduct: 'SIMULATOR',
        method: 'GET',
        endpoint: '(no LinkedIn request)',
        policyStatus: 'PASS',
        httpStatus: 200,
        summary: `Simulator scenario "${preset.label}" ($${nextRoi.monthlyAdSpend.toLocaleString()}/mo spend, ${nextRoi.salesCycleDays}d sales cycle, ${nextRoi.crmSyncLagDays}d sync lag). ROI figures are estimates, not an Ads API response.`,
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
          endpoint: companySegmentPath(STAGE_METADATA.ENGAGED.segmentId),
          policyStatus: 'PASS',
          httpStatus: 201,
          summary: mutation.actionSummary,
          headers: { 'X-RestLi-Method': 'BATCH_CREATE' },
          payload: {
            elements: [{ action: 'ADD', companyName: target.name }],
            note: 'Company DMP streaming uses BATCH_CREATE. Matched Audiences Default allows this. The Advertising Development 5-account edit cap does not apply.',
          },
          response: { elements: [{ status: 201 }] },
        });
      } else {
        trace = createTraceEvent({
          apiProduct: 'ADVERTISING',
          method: 'GET',
          endpoint: memberCompanyAnalyticsPath(),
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
      const leadUrn = 'urn:li:leadGenFormResponse:8f7356abcd9-8d5c-49ca-931b-513123abc9-4';
      const updatedAccounts = state.accounts.map((a) =>
        a.id === action.accountId ? mutation.updatedAccount : a
      );

      const leadTrace = createTraceEvent({
        apiProduct: 'LEAD_SYNC',
        method: 'GET',
        endpoint: leadFormResponsesPath(),
        policyStatus: 'PASS',
        httpStatus: 200,
        summary: `${mutation.actionSummary} Lead Sync Standard allows this read with r_marketing_leadgen_automation. rw_ads cannot read it.`,
        payload: {
          requiredScope: 'r_marketing_leadgen_automation',
          owner: LINKEDIN_CONSTANTS.EXAMPLE_AD_ACCOUNT_URN,
          leadType: 'SPONSORED',
        },
        response: {
          elements: [
            {
              id: leadUrn,
              leadType: 'SPONSORED',
              owner: { sponsoredAccount: LINKEDIN_CONSTANTS.EXAMPLE_AD_ACCOUNT_URN },
            },
          ],
        },
      });
      const audienceTrace = mutation.queuedForManualCsv
        ? createTraceEvent({
            apiProduct: 'SIMULATOR',
            method: 'POST',
            endpoint: '(queued locally until the weekly company batch)',
            policyStatus: 'PASS',
            httpStatus: 200,
            summary:
              'Manual mode holds the company add until the weekly batch. Matched Audiences Default would accept POST /dmpSegments/{id}/companies. This is not a tier block.',
            payload: { elements: [{ action: 'ADD', companyName: target.name }] },
            response: { queued: true },
          })
        : createTraceEvent({
            apiProduct: 'MATCHED_AUDIENCES',
            method: 'POST',
            endpoint: companySegmentPath(STAGE_METADATA.IN_PIPELINE.segmentId),
            policyStatus: 'PASS',
            httpStatus: 201,
            headers: { 'X-RestLi-Method': 'BATCH_CREATE' },
            summary:
              'Added the account to the in-pipeline company segment. Delivery still waits until 300 members match.',
            payload: { elements: [{ action: 'ADD', companyName: target.name }] },
            response: { elements: [{ status: 201 }] },
          });

      return {
        ...state,
        accounts: updatedAccounts,
        traceEvents: appendTrace(appendTrace(state.traceEvents, leadTrace), audienceTrace),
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
        apiProduct: state.abmConfig.mode === 'API_NATIVE' ? 'MATCHED_AUDIENCES' : 'SIMULATOR',
        method: 'POST',
        endpoint:
          state.abmConfig.mode === 'API_NATIVE'
            ? companySegmentPath(STAGE_METADATA.SUPPRESSED.segmentId)
            : '(queued locally until the weekly company batch)',
        policyStatus: 'PASS',
        httpStatus: state.abmConfig.mode === 'API_NATIVE' ? 201 : 200,
        headers:
          state.abmConfig.mode === 'API_NATIVE'
            ? { 'X-RestLi-Method': 'BATCH_CREATE' }
            : undefined,
        summary: mutation.actionSummary,
        payload: {
          elements: [{ action: 'ADD', companyName: target.name }],
          crmStage: action.stage,
          note: 'Exclusion is a company audience used as a campaign exclusion. It must reach 300 matched members before LinkedIn will apply it. There is no /exclusions subresource.',
        },
        response:
          state.abmConfig.mode === 'API_NATIVE'
            ? { elements: [{ status: 201 }] }
            : { queuedUntilWeeklyCompanyBatch: true },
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
        endpoint: companySegmentPath(STAGE_METADATA.ENGAGED.segmentId),
        policyStatus: 'PASS',
        httpStatus: 201,
        headers: { 'X-RestLi-Method': 'BATCH_CREATE' },
        summary:
          syncedCount > 0
            ? `Weekly manual CSV batch processed: synced ${syncedCount} queued account stage transition${syncedCount > 1 ? 's' : ''}.`
            : 'Weekly manual CSV batch executed: 0 pending account transitions in queue.',
        payload: {
          elements: state.accounts
            .filter((account) => account.pendingManualState)
            .map((account) => ({ action: 'ADD', companyName: account.name })),
          accountsUpdated: syncedCount,
          note: 'Campaign Manager CSV uploads are a separate UI path (up to 300,000 rows). The API streams company rows with BATCH_CREATE. Matched Audiences Default allows this call.',
        },
        response: {
          elements: state.accounts
            .filter((account) => account.pendingManualState)
            .map(() => ({ status: 201 })),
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

    case 'UPDATE_CAPI_INPUT': {
      const nextInput = { ...state.capiInput, ...action.patch };
      nextInput.postClickAttributionWindowDays = clampPostClickWindow(
        nextInput.conversionType,
        nextInput.postClickAttributionWindowDays
      );
      return {
        ...state,
        activePresetId: null,
        capiInput: nextInput,
      };
    }

    case 'SELECT_CAPI_PRESET': {
      const preset = CAPI_PRESETS.find((p) => p.id === action.presetId);
      if (!preset) return state;
      const result = evaluateCapiSimulation(preset.input);
      const trace = createTraceEvent({
        apiProduct: 'CAPI',
        method: 'POST',
        endpoint: '/rest/conversionEvents',
        policyStatus: result.ingestionStatus === 'ACCEPTED' ? 'PASS' : 'BLOCKED',
        httpStatus: result.httpStatus,
        summary: `Preset "${preset.shortLabel}" → ${result.status} (HTTP ${result.httpStatus}). Match ~${result.estimatedMatchProbability}% and health ${result.signalHealthScore}/100 are simulator estimates.`,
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
        policyStatus: result.ingestionStatus === 'ACCEPTED' ? 'PASS' : 'BLOCKED',
        httpStatus: result.httpStatus,
        summary: `POST /rest/conversionEvents for ${state.capiInput.conversionType} on day ${state.capiInput.daysSinceTouchpoint} (upload lag ${state.capiInput.uploadLagDays}d) → ${result.status}.`,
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
      const encodedPost = encodeURIComponent(post.urn);
      const blocked = devTierBlocksWrite(state, devGuard, {
        apiProduct: 'ADVERTISING',
        method: 'POST',
        endpoint: creativesCollectionPath(),
        summary: `Sponsor ${post.urn}`,
        payload: {
          content: { reference: post.urn },
          campaign: campaignUrn,
          intendedStatus: 'DRAFT',
        },
      });
      if (blocked) return blocked;

      const updatedPosts = state.organicPosts.map((p) =>
        p.id === action.postId
          ? { ...p, promoted: true, sponsoredCampaignUrn: campaignUrn }
          : p
      );

      const readTrace = createTraceEvent({
        apiProduct: 'COMMUNITY',
        method: 'GET',
        endpoint: `/rest/posts/${encodedPost}`,
        policyStatus: 'PASS',
        httpStatus: 200,
        summary: `Read organic post before sponsoring it (${post.engagementRate.toFixed(2)}% engagement, simulator threshold ${state.organicThreshold}%).`,
        payload: { postUrn: post.urn, author: post.author },
      });
      const writeTrace = createTraceEvent({
        apiProduct: 'ADVERTISING',
        method: 'POST',
        endpoint: creativesCollectionPath(),
        policyStatus: 'PASS',
        httpStatus: 201,
        summary: `Created a draft creative referencing ${post.urn}. The Creatives API lives at /rest/adAccounts/{id}/creatives. There is no sponsorOrganicPost action.`,
        payload: {
          content: { reference: post.urn },
          campaign: campaignUrn,
          intendedStatus: 'DRAFT',
        },
        response: { status: 201, 'x-restli-id': 'urn:li:sponsoredCreative:8841001' },
      });

      return {
        ...state,
        organicPosts: updatedPosts,
        traceEvents: appendTrace(appendTrace(state.traceEvents, readTrace), writeTrace),
      };
    }

    case 'DEPLOY_COUNTER_PLAY': {
      const ad = state.competitorAds.find((a) => a.id === action.adId);
      if (!ad) return state;

      const blocked = devTierBlocksWrite(state, devGuard, {
        apiProduct: 'ADVERTISING',
        method: 'POST',
        endpoint: creativesCollectionPath(),
        summary: `Draft a counter creative after reading ${ad.competitor} in the Ad Library`,
        payload: {
          content: { reference: 'urn:li:share:6778045555198214144' },
          campaign: 'urn:li:sponsoredCampaign:360035215',
          intendedStatus: 'DRAFT',
        },
      });
      if (blocked) return blocked;

      const updatedAds = state.competitorAds.map((a) =>
        a.id === action.adId ? { ...a, counterDeployed: true } : a
      );

      const readTrace = createTraceEvent({
        apiProduct: 'AD_LIBRARY',
        method: 'GET',
        endpoint: adLibrarySearchPath(ad.competitor),
        policyStatus: 'PASS',
        httpStatus: 200,
        summary: `Ad Library is read-only and limited to approved research use. This search is one advertiser (${ad.competitor}), not a write.`,
        payload: {
          advertiser: ad.competitor,
          daysActive: ad.daysActive,
          format: ad.format,
        },
      });
      const writeTrace = createTraceEvent({
        apiProduct: 'ADVERTISING',
        method: 'POST',
        endpoint: creativesCollectionPath(),
        policyStatus: 'PASS',
        httpStatus: 201,
        summary: `Draft creative in your own ad account, informed by the ${ad.competitor} ad (${ad.daysActive} days active). The Ad Library API cannot create ads.`,
        payload: {
          content: { reference: 'urn:li:share:6778045555198214144' },
          campaign: 'urn:li:sponsoredCampaign:360035215',
          intendedStatus: 'DRAFT',
          counterPlayStrategy: ad.counterPlayIdea,
          exclusionOrInclusionSegment: STAGE_METADATA[ad.targetFunnelStage].segmentUrn,
        },
        response: { status: 201, 'x-restli-id': 'urn:li:sponsoredCreative:8841002' },
      });

      return {
        ...state,
        competitorAds: updatedAds,
        traceEvents: appendTrace(appendTrace(state.traceEvents, readTrace), writeTrace),
      };
    }

    case 'SET_WRITE_ACCOUNTS': {
      const count = Math.max(1, Math.min(10, action.count));
      const guard = evaluateDevTierWriteGuard(count);
      const trace = createTraceEvent({
        apiProduct: 'SIMULATOR',
        method: 'GET',
        endpoint: '(no LinkedIn request)',
        policyStatus: guard.allowed ? 'PASS' : 'BLOCKED',
        httpStatus: 200,
        summary: guard.message,
        payload: {
          activeWriteAccounts: count,
          devTierEditLimit: LINKEDIN_CONSTANTS.DEV_TIER_WRITE_ACCOUNT_LIMIT,
          testAccountCreateLimit: LINKEDIN_CONSTANTS.DEV_TIER_TEST_ACCOUNT_CREATE_LIMIT,
          note: 'Development tier is an application access level. It is not a tier query on /rest/adAccounts. HTTP 429, when it happens, means the daily application or member quota is exhausted and resets at midnight UTC. The error body is described by the X-RestLi-Error-Response header. LinkedIn does not publish a Retry-After countdown for that quota.',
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

    case 'RUN_ACCESS_CALL': {
      const plan = planAccessCall(action.callId, {
        activeWriteAccounts: state.activeWriteAccounts,
        testAdAccountsCreated: state.testAdAccountsCreated,
        dmpSegmentCount: state.dmpSegmentCount,
        capiInput: state.capiInput,
      });
      const traceEvents = plan.traces.reduce(
        (events, trace) => appendTrace(events, createTraceEvent(trace)),
        state.traceEvents
      );
      return {
        ...state,
        traceEvents,
        testAdAccountsCreated: plan.testAdAccountsCreated ?? state.testAdAccountsCreated,
        dmpSegmentCount: plan.dmpSegmentCount ?? state.dmpSegmentCount,
      };
    }

    case 'APPLY_PROSPECT': {
      const next = personalize({
        accounts: state.accounts,
        abmConfig: state.abmConfig,
        roiInput: state.roiInput,
        capiInput: state.capiInput,
        profile: action.profile,
      });
      return {
        ...state,
        prospect: next.profile,
        activeIndustryId: next.profile.industryId,
        accounts: next.accounts,
        abmConfig: next.abmConfig,
        roiInput: next.roiInput,
        capiInput: next.capiInput,
      };
    }

    case 'START_CHALLENGE': {
      const setup = challengeSetup(action.challengeId);
      return {
        ...state,
        challengeId: action.challengeId,
        abmConfig: { ...state.abmConfig, mode: setup.mode },
        roiInput: {
          ...state.roiInput,
          crmSyncLagDays: setup.lag,
          apiStreamingSuppression: false,
        },
        capiInput: {
          ...state.capiInput,
          uploadLagDays: setup.lag,
          postClickAttributionWindowDays:
            setup.window ?? state.capiInput.postClickAttributionWindowDays,
        },
      };
    }

    case 'SET_CHALLENGE':
      return { ...state, challengeId: action.challengeId };

    case 'UPDATE_SPEND_KNOBS':
      return { ...state, spendKnobs: sanitizeSpendKnobs({ ...state.spendKnobs, ...action.patch }) };

    case 'APPLY_SHARE': {
      const profile = profileFromShare(action.share);
      const next = personalize({
        accounts: state.accounts,
        abmConfig: state.abmConfig,
        roiInput: state.roiInput,
        capiInput: state.capiInput,
        profile,
      });
      return {
        ...state,
        prospect: next.profile,
        activeIndustryId: next.profile.industryId,
        challengeId: action.share.challenge,
        accounts: next.accounts,
        abmConfig: {
          ...next.abmConfig,
          mode: action.share.mode,
          engagementThreshold: action.share.threshold,
        },
        roiInput: {
          ...next.roiInput,
          crmSyncLagDays: action.share.lag,
          apiStreamingSuppression: action.share.mode === 'API_NATIVE',
        },
        capiInput: {
          ...next.capiInput,
          uploadLagDays: action.share.lag,
          postClickAttributionWindowDays: clampPostClickWindow(
            next.capiInput.conversionType,
            action.share.window
          ),
        },
        spendKnobs: sanitizeSpendKnobs(action.share),
      };
    }

    case 'APPLY_AGENT_MOVE': {
      const move = applyAgentMove(action.moveId, state.accounts, state.abmConfig, state.capiInput);
      if (!move) return state;
      const nextMode = move.mode ?? state.abmConfig.mode;
      const nextLag = move.uploadLagDays ?? state.capiInput.uploadLagDays;
      const committee = move.committeeSize ?? state.abmConfig.avgCommitteeSize;
      const tierCounts = move.tierCounts ?? state.abmConfig.tierCounts;
      const targetAccounts =
        move.targetAccounts ??
        tierCounts.TIER_1 + tierCounts.TIER_2 + tierCounts.TIER_3;
      return {
        ...state,
        prospect: {
          ...state.prospect,
          committeeSize: committee,
          targetAccounts,
          monthlyBudget: state.abmConfig.monthlyBudget,
        },
        abmConfig: {
          ...state.abmConfig,
          mode: nextMode,
          avgCommitteeSize: committee,
          tierCounts,
        },
        roiInput: {
          ...state.roiInput,
          crmSyncLagDays: nextLag,
          apiStreamingSuppression: nextMode === 'API_NATIVE',
        },
        capiInput: {
          ...state.capiInput,
          uploadLagDays: nextLag,
          postClickAttributionWindowDays:
            move.postClickWindowDays ?? state.capiInput.postClickAttributionWindowDays,
        },
      };
    }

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
  exportPlan: () => void;
  exportScenarioJson: () => void;
}

function downloadText(body: string, filename: string, mime: string) {
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const SimulationContext = createContext<SimulationContextValue | null>(null);

export function SimulationProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(simulationReducer, undefined, createInitialState);

  useEffect(() => {
    const share = readPlayParam(window.location.search);
    if (share) dispatch({ type: 'APPLY_SHARE', share });
  }, []);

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

  const exportPlan = () => {
    const industry = INDUSTRY_BENCHMARK_PRESETS.find((item) => item.id === state.activeIndustryId);
    const markdown = formatStrategySummary({
      industryName: industry?.name ?? 'Custom plan',
      config: state.abmConfig,
      metrics: stageMetrics,
      capiInput: state.capiInput,
      capi: capiResult,
      waste: wastedSpend,
      roi: roiSavings,
    });
    downloadText(markdown, `linkedin-abm-plan-${Date.now()}.md`, 'text/markdown');
  };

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

    downloadText(
      JSON.stringify(snapshot, null, 2),
      `linkedin-abm-technical-${Date.now()}.json`,
      'application/json'
    );
  };

  const value = useMemo<SimulationContextValue>(
    () => ({
      state,
      dispatch,
      stageMetrics,
      wastedSpend,
      roiSavings,
      capiResult,
      exportPlan,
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
