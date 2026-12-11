import type {
  AbmConfig,
  AccountState,
  StageMetrics,
  TargetAccount,
  WastedSpendReport,
} from '../types';
import { LINKEDIN_CONSTANTS, STAGE_METADATA } from './constants';

const ORDERED_STAGES: readonly AccountState[] = [
  'COLD',
  'ENGAGED',
  'IN_PIPELINE',
  'SUPPRESSED',
] as const;

/**
 * Computes total universe accounts across Tier 1 / 2 / 3 sliders and distributes
 * background cohort accounts cleanly alongside interactive accounts so every slider
 * adjustment and account mutation immediately reflects on the 300-member floor.
 */
export function calculateStageMetrics(
  accounts: TargetAccount[],
  config: AbmConfig
): StageMetrics[] {
  const totalConfiguredUniverse =
    config.tierCounts.TIER_1 + config.tierCounts.TIER_2 + config.tierCounts.TIER_3;

  // Background cohort represents the rest of the configured target account universe
  // beyond the interactive flagship cards currently listed in the inspector.
  const backgroundPool = Math.max(0, totalConfiguredUniverse - accounts.length);

  // Baseline proportional split of background accounts so COLD & ENGAGED start viable
  // while IN_PIPELINE demonstrates the 300-member floor guardrail until scaled up.
  const bgDistribution: Record<AccountState, number> = {
    COLD: Math.round(backgroundPool * 0.54),
    ENGAGED: Math.round(backgroundPool * 0.30),
    IN_PIPELINE: Math.round(backgroundPool * 0.04),
    SUPPRESSED: Math.max(
      0,
      backgroundPool -
        Math.round(backgroundPool * 0.54) -
        Math.round(backgroundPool * 0.30) -
        Math.round(backgroundPool * 0.04)
    ),
  };

  return ORDERED_STAGES.map((stage) => {
    const interactiveInStage = accounts.filter((a) => a.state === stage);
    const accountCount = interactiveInStage.length + bgDistribution[stage];

    // Audience Size = Stage Accounts * Avg Committee Size * Estimated Match Rate (70%)
    const totalMembers = Math.round(accountCount * config.avgCommitteeSize);
    const estimatedMatchedMembers = Math.round(
      totalMembers * LINKEDIN_CONSTANTS.ESTIMATED_MATCH_RATE
    );

    const deficitToFloor = Math.max(
      0,
      LINKEDIN_CONSTANTS.MATCHED_AUDIENCE_MIN_MEMBERS - estimatedMatchedMembers
    );

    let deliveryStatus: StageMetrics['deliveryStatus'] = 'ACTIVE';
    if (stage === 'SUPPRESSED') {
      deliveryStatus =
        estimatedMatchedMembers >= LINKEDIN_CONSTANTS.MATCHED_AUDIENCE_MIN_MEMBERS
          ? 'EXCLUDED'
          : 'EXCLUDED';
    } else if (estimatedMatchedMembers < LINKEDIN_CONSTANTS.MATCHED_AUDIENCE_MIN_MEMBERS) {
      deliveryStatus = 'DELIVERY_BLOCKED';
    }

    return {
      state: stage,
      label: STAGE_METADATA[stage].label,
      subtitle: STAGE_METADATA[stage].subtitle,
      accountCount,
      totalMembers,
      estimatedMatchedMembers,
      deliveryStatus,
      deficitToFloor,
    };
  });
}

/**
 * Evaluates the exact Wasted Spend formula from the specification:
 * Wasted Spend (Weekly Lag) = (Closed/Disqualified Accounts) * (Monthly Budget / Total Accounts) * (7 / 30.5)
 * In API-Native mode, programmatic DMP eviction reduces spend waste to $0.00.
 */
export function calculateWastedSpend(
  accounts: TargetAccount[],
  stageMetrics: StageMetrics[],
  config: AbmConfig
): WastedSpendReport {
  const totalUniverseAccounts = Math.max(
    1,
    stageMetrics.reduce((sum, s) => sum + s.accountCount, 0)
  );

  const suppressedStage = stageMetrics.find((s) => s.state === 'SUPPRESSED');
  const pendingManualEvictionCount = accounts.filter(
    (a) => a.pendingManualState === 'SUPPRESSED' && a.state !== 'SUPPRESSED'
  ).length;

  // Closed/Disqualified accounts experiencing exposure lag during weekly CSV cycles
  const closedOrDisqualifiedAccounts =
    (suppressedStage?.accountCount ?? 0) + pendingManualEvictionCount;

  const budgetPerAccountMonthly = config.monthlyBudget / totalUniverseAccounts;

  const manualWeeklyWaste =
    closedOrDisqualifiedAccounts *
    budgetPerAccountMonthly *
    (LINKEDIN_CONSTANTS.MANUAL_CSV_CYCLE_DAYS / LINKEDIN_CONSTANTS.DAYS_PER_MONTH);

  // Average monthly waste across recurring weekly refresh lag windows
  const manualMonthlyWaste = manualWeeklyWaste * (LINKEDIN_CONSTANTS.DAYS_PER_MONTH / 7) * 0.5;
  const manualAnnualWaste = manualMonthlyWaste * 12;

  return {
    suppressedOrClosedCount: closedOrDisqualifiedAccounts,
    pendingManualEvictionCount,
    totalUniverseAccounts,
    budgetPerAccountMonthly,
    manualWeeklyWaste: roundCurrency(manualWeeklyWaste),
    manualMonthlyWaste: roundCurrency(manualMonthlyWaste),
    manualAnnualWaste: roundCurrency(manualAnnualWaste),
    apiNativeWaste: 0,
    savingsMonthly: roundCurrency(manualMonthlyWaste),
    averageLagDays: LINKEDIN_CONSTANTS.MANUAL_AVG_EXPOSURE_DAYS,
  };
}

export interface AccountMutationResult {
  updatedAccount: TargetAccount;
  previousState: AccountState;
  transitioned: boolean;
  queuedForManualCsv: boolean;
  actionSummary: string;
}

export function applyEngagementIncrement(
  account: TargetAccount,
  config: AbmConfig
): AccountMutationResult {
  const previousState = account.state;
  const nextEngagements = account.engagements30d + 1;
  const shouldPromote =
    previousState === 'COLD' && nextEngagements >= config.engagementThreshold;

  if (!shouldPromote) {
    return {
      updatedAccount: {
        ...account,
        engagements30d: nextEngagements,
        lastActivityTimestamp: Date.now(),
      },
      previousState,
      transitioned: false,
      queuedForManualCsv: false,
      actionSummary: `${account.name} reached ${nextEngagements} committee engagements (threshold: ${config.engagementThreshold}).`,
    };
  }

  if (config.mode === 'API_NATIVE') {
    return {
      updatedAccount: {
        ...account,
        engagements30d: nextEngagements,
        state: 'ENGAGED',
        pendingManualState: undefined,
        crmStage: account.crmStage === 'DISCOVERY' ? 'EVALUATION' : account.crmStage,
        lastActivityTimestamp: Date.now(),
      },
      previousState,
      transitioned: true,
      queuedForManualCsv: false,
      actionSummary: `${account.name} crossed ${config.engagementThreshold} engagements — promoted COLD -> ENGAGED via real-time DMP mutation.`,
    };
  }

  return {
    updatedAccount: {
      ...account,
      engagements30d: nextEngagements,
      pendingManualState: 'ENGAGED',
      lastActivityTimestamp: Date.now(),
    },
    previousState,
    transitioned: false,
    queuedForManualCsv: true,
    actionSummary: `${account.name} crossed ${config.engagementThreshold} engagements — queued for weekly CSV batch upload (Manual Agency Mode).`,
  };
}

export function applyLeadGenFormSubmission(
  account: TargetAccount,
  config: AbmConfig
): AccountMutationResult {
  const previousState = account.state;
  if (config.mode === 'API_NATIVE') {
    return {
      updatedAccount: {
        ...account,
        engagements30d: account.engagements30d + 2,
        state: 'IN_PIPELINE',
        pendingManualState: undefined,
        crmStage: 'PROPOSAL',
        lastActivityTimestamp: Date.now(),
      },
      previousState,
      transitioned: previousState !== 'IN_PIPELINE',
      queuedForManualCsv: false,
      actionSummary: `Lead Sync webhook ingested for ${account.name} — promoted ${previousState} -> IN_PIPELINE immediately.`,
    };
  }

  return {
    updatedAccount: {
      ...account,
      engagements30d: account.engagements30d + 2,
      pendingManualState: 'IN_PIPELINE',
      crmStage: 'PROPOSAL',
      lastActivityTimestamp: Date.now(),
    },
    previousState,
    transitioned: false,
    queuedForManualCsv: true,
    actionSummary: `Lead Gen Form submitted by ${account.name} — awaiting weekly manual CSV audience refresh.`,
  };
}

export function applyCrmClosure(
  account: TargetAccount,
  crmStage: 'CLOSED_WON' | 'DISQUALIFIED',
  config: AbmConfig
): AccountMutationResult {
  const previousState = account.state;
  const label = crmStage === 'CLOSED_WON' ? 'Closed-Won' : 'Disqualified';

  if (config.mode === 'API_NATIVE') {
    return {
      updatedAccount: {
        ...account,
        state: 'SUPPRESSED',
        pendingManualState: undefined,
        crmStage,
        lastActivityTimestamp: Date.now(),
      },
      previousState,
      transitioned: previousState !== 'SUPPRESSED',
      queuedForManualCsv: false,
      actionSummary: `${account.name} marked ${label} in CRM — excluded instantly via Matched Audiences streaming endpoint ($0.00 spend lag).`,
    };
  }

  return {
    updatedAccount: {
      ...account,
      pendingManualState: 'SUPPRESSED',
      crmStage,
      lastActivityTimestamp: Date.now(),
    },
    previousState,
    transitioned: false,
    queuedForManualCsv: true,
    actionSummary: `${account.name} marked ${label} in CRM — continues serving ads until next weekly CSV upload (wasted spend accruing).`,
  };
}

export function flushManualCsvSync(accounts: TargetAccount[]): {
  updatedAccounts: TargetAccount[];
  syncedCount: number;
} {
  let syncedCount = 0;
  const updatedAccounts = accounts.map((acc) => {
    if (acc.pendingManualState && acc.pendingManualState !== acc.state) {
      syncedCount += 1;
      return {
        ...acc,
        state: acc.pendingManualState,
        pendingManualState: undefined,
        lastActivityTimestamp: Date.now(),
      };
    }
    return acc;
  });
  return { updatedAccounts, syncedCount };
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}
