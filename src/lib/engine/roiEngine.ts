import type {
  AbmConfig,
  CapiSimulationInput,
  StageMetrics,
} from '../types';
import { LINKEDIN_CONSTANTS } from './constants';
import { evaluateCapiSimulation } from './capiEngine';

export interface RoiSimulatorInput {
  monthlyAdSpend: number;
  avgDealAcv: number;
  salesCycleDays: number;
  crmSyncLagDays: number;
  monthlyMqlToSqlRate: number; // percentage e.g. 22
  sqlToClosedWonRate: number; // percentage e.g. 25
  blendedCpl: number; // cost per lead e.g. 160
  crmCachedClickId: boolean;
  useLeadGenFormUrn: boolean;
  includePersonalEmailHash: boolean;
  apiStreamingSuppression: boolean;
}

export interface DemandFunnelStep {
  id: string;
  label: string;
  sublabel: string;
  manualCount: number;
  apiCount: number;
  manualValueUsd: number;
  apiValueUsd: number;
  conversionPct: number;
  status: 'NOMINAL' | 'WARNING' | 'LEAKING';
  note: string;
}

export interface RoiSavingsBreakdown {
  // Spend Waste Eliminated
  monthlySuppressionWasteManual: number;
  monthlySuppressionWasteApi: number;
  monthlyUnderFloorInefficiency: number;
  monthlyTotalAdWasteSaved: number;
  annualAdSpendSaved: number;

  // Attribution & Signal Recovery
  manualMatchRatePct: number;
  apiMatchRatePct: number;
  manualAttributionBlockedReason: string | null;
  monthlyClosedWonRevenue: number;
  manualVisibleRevenueMonthly: number;
  apiVisibleRevenueMonthly: number;
  annualRecoveredAttribution: number;

  // Bidding Optimization Lift (feeding SQL/Won signals vs noisy MQLs)
  projectedSqlLiftPct: number;
  additionalAnnualPipeline: number;
  additionalAnnualClosedRevenue: number;

  // Headline ROAS & Total Annual Financial Impact
  manualEffectiveRoas: number;
  apiEffectiveRoas: number;
  totalAnnualEconomicImpact: number;

  // Demand Waterfall Steps
  funnelSteps: DemandFunnelStep[];

  // 12-Month Cumulative Projection Series for Recharts
  monthlyProjection: {
    month: string;
    manualCumulativeWaste: number;
    apiCumulativeSavings: number;
    apiRecoveredAttribution: number;
  }[];
}

export const INITIAL_ROI_INPUT: RoiSimulatorInput = {
  monthlyAdSpend: 35000,
  avgDealAcv: 65000,
  salesCycleDays: 110,
  crmSyncLagDays: 7,
  monthlyMqlToSqlRate: 24,
  sqlToClosedWonRate: 22,
  blendedCpl: 155,
  crmCachedClickId: true,
  useLeadGenFormUrn: true,
  includePersonalEmailHash: false,
  apiStreamingSuppression: true,
};

export interface RoiPresetScenario {
  id: string;
  label: string;
  summary: string;
  patch: Partial<RoiSimulatorInput>;
  mode: 'API_NATIVE' | 'MANUAL_AGENCY';
}

export const ROI_PRESET_SCENARIOS: RoiPresetScenario[] = [
  {
    id: 'enterprise_abm',
    label: 'Enterprise ABM (110-Day Cycle)',
    summary: '$35k/mo spend, $65k deals. Keeps tracking buyers well past Day 30 cookie expiration.',
    mode: 'API_NATIVE',
    patch: {
      monthlyAdSpend: 35000,
      avgDealAcv: 65000,
      salesCycleDays: 110,
      crmSyncLagDays: 1,
      blendedCpl: 155,
      monthlyMqlToSqlRate: 24,
      sqlToClosedWonRate: 22,
      crmCachedClickId: true,
      useLeadGenFormUrn: true,
      includePersonalEmailHash: false,
      apiStreamingSuppression: true,
    },
  },
  {
    id: 'manual_agency_leak',
    label: 'Typical Manual Agency Setup',
    summary: 'Weekly spreadsheet uploads waste ad budget on closed deals and miss buyers after Day 30.',
    mode: 'MANUAL_AGENCY',
    patch: {
      monthlyAdSpend: 45000,
      avgDealAcv: 80000,
      salesCycleDays: 135,
      crmSyncLagDays: 7,
      blendedCpl: 175,
      monthlyMqlToSqlRate: 20,
      sqlToClosedWonRate: 20,
      crmCachedClickId: false,
      useLeadGenFormUrn: false,
      includePersonalEmailHash: false,
      apiStreamingSuppression: false,
    },
  },
  {
    id: 'broken_quarterly_etl',
    label: 'Quarterly Spreadsheet Uploads',
    summary: 'Uploading CRM data 95 days late misses LinkedIn’s 90-day cutoff—zero deals get credited.',
    mode: 'MANUAL_AGENCY',
    patch: {
      monthlyAdSpend: 60000,
      avgDealAcv: 95000,
      salesCycleDays: 90,
      crmSyncLagDays: 95,
      blendedCpl: 190,
      monthlyMqlToSqlRate: 22,
      sqlToClosedWonRate: 24,
      crmCachedClickId: true,
      useLeadGenFormUrn: true,
      includePersonalEmailHash: true,
      apiStreamingSuppression: false,
    },
  },
  {
    id: 'high_velocity_saas',
    label: 'Mid-Market SaaS ($25k Deals)',
    summary: '$20k/mo spend, 45-day cycle. Fast CRM feedback loop lifts qualified pipeline.',
    mode: 'API_NATIVE',
    patch: {
      monthlyAdSpend: 20000,
      avgDealAcv: 25000,
      salesCycleDays: 45,
      crmSyncLagDays: 0,
      blendedCpl: 110,
      monthlyMqlToSqlRate: 28,
      sqlToClosedWonRate: 25,
      crmCachedClickId: true,
      useLeadGenFormUrn: true,
      includePersonalEmailHash: true,
      apiStreamingSuppression: true,
    },
  },
];

/**
 * Pure deterministic calculator comparing Manual Agency LinkedIn operations
 * against an API-Native Closed-Loop ABM + CAPI architecture.
 */
export function calculateRoiAndDemandFlow(
  roi: RoiSimulatorInput,
  abmConfig: AbmConfig,
  stageMetrics: StageMetrics[]
): RoiSavingsBreakdown {
  const totalAccounts = Math.max(
    1,
    stageMetrics.reduce((sum, s) => sum + s.accountCount, 0)
  );
  const suppressedStage = stageMetrics.find((s) => s.state === 'SUPPRESSED');
  const blockedStages = stageMetrics.filter(
    (s) => s.deliveryStatus === 'DELIVERY_BLOCKED'
  );

  const closedAccounts = Math.max(
    6,
    suppressedStage?.accountCount ?? Math.round(totalAccounts * 0.16)
  );
  const spendPerAccountMonthly = roi.monthlyAdSpend / totalAccounts;

  // 1. Weekly CSV Suppression Lag Waste Formula from Spec
  // Each closed/disqualified account keeps burning budget during manual export lag
  const effectiveManualLagDays = Math.max(7, Math.min(30, roi.crmSyncLagDays || 7));
  const weeklyLagCycleWaste =
    closedAccounts *
    spendPerAccountMonthly *
    (LINKEDIN_CONSTANTS.MANUAL_CSV_CYCLE_DAYS / LINKEDIN_CONSTANTS.DAYS_PER_MONTH);

  // Scale monthly waste cleanly based on recurring refresh lag
  const monthlySuppressionWasteManual = Math.min(
    roi.monthlyAdSpend * 0.28,
    weeklyLagCycleWaste * (effectiveManualLagDays >= 14 ? 2.6 : 2.1)
  );
  const monthlySuppressionWasteApi = roi.apiStreamingSuppression
    ? 0
    : monthlySuppressionWasteManual;

  // Under-300 Floor dead-segment inefficiency (unmonitored paused/over-concentrated segments)
  const monthlyUnderFloorInefficiency =
    blockedStages.length > 0 ? roi.monthlyAdSpend * 0.045 * blockedStages.length : 0;

  const monthlyTotalAdWasteSaved =
    monthlySuppressionWasteManual -
    monthlySuppressionWasteApi +
    (abmConfig.mode === 'API_NATIVE' ? monthlyUnderFloorInefficiency : 0);

  const annualAdSpendSaved = monthlyTotalAdWasteSaved * 12;

  // 2. Evaluate Manual vs API-Native Attribution via the pure CAPI engine
  const manualCapiInput: CapiSimulationInput = {
    daysSinceTouchpoint: roi.salesCycleDays,
    uploadLagDays: Math.max(7, roi.crmSyncLagDays),
    conversionType: 'PURCHASE',
    hasLiFatId: true,
    crmCachedLiFatId: false, // Manual agency relies on 30d browser cookie
    hasLeadUrn: false,
    hasWorkEmail: true, // Manual CSV uploads typically only contain corporate CRM email
    hasPersonalEmail: false,
    hasPhoneNumber: false,
    hasFirstLastName: false,
    insightTagFiredSameEventId: false,
    conversionValue: roi.avgDealAcv,
    // The comparison leaves this rule on the API click default of 30, not Campaign Manager's 90.
    postClickAttributionWindowDays: 30,
  };

  const apiCapiInput: CapiSimulationInput = {
    daysSinceTouchpoint: roi.salesCycleDays,
    uploadLagDays: Math.min(1, roi.crmSyncLagDays), // Real-time webhook (<24h)
    conversionType: 'PURCHASE',
    hasLiFatId: true,
    crmCachedLiFatId: roi.crmCachedClickId,
    hasLeadUrn: roi.useLeadGenFormUrn,
    hasWorkEmail: true,
    hasPersonalEmail: roi.includePersonalEmailHash,
    hasPhoneNumber: false,
    hasFirstLastName: true,
    insightTagFiredSameEventId: false,
    conversionValue: roi.avgDealAcv,
    // PURCHASE rules may be set to 365 days. A closed-loop plan does that explicitly.
    postClickAttributionWindowDays: 365,
  };

  const manualEval = evaluateCapiSimulation(manualCapiInput);
  const apiEval = evaluateCapiSimulation(apiCapiInput);

  const manualAttributionBlockedReason =
    manualEval.status === 'REJECTED_90D_UPLOAD_LIMIT'
      ? `Rejected: Uploading CRM deals ${manualCapiInput.uploadLagDays} days late exceeds LinkedIn's 90-day limit`
      : manualEval.status === 'ACCEPTED_OUTSIDE_WINDOW'
        ? `The manual rule is still on a ${manualEval.applicableLookbackDays}-day click window, the API default, so a day-${manualCapiInput.daysSinceTouchpoint} purchase is not credited. Campaign Manager starts at 90`
        : manualEval.cookieExpired
          ? 'Browser cookie expired after 30 days. Simulator estimate: work email alone matches about 25% of members. That percentage is not a LinkedIn statistic.'
          : null;

  const manualMatchRatePct =
    manualEval.status === 'REJECTED_90D_UPLOAD_LIMIT' ||
    manualEval.status === 'ACCEPTED_OUTSIDE_WINDOW'
      ? 0
      : manualEval.estimatedMatchProbability;

  const apiMatchRatePct =
    apiEval.status === 'REJECTED_90D_UPLOAD_LIMIT' ||
    apiEval.status === 'ACCEPTED_OUTSIDE_WINDOW'
      ? 0
      : apiEval.estimatedMatchProbability;

  // 3. Demand Waterfall Math (MQL -> SQL -> Closed-Won)
  const monthlyMqls = Math.max(10, Math.round(roi.monthlyAdSpend / roi.blendedCpl));
  const manualSqls = Math.max(
    1,
    Math.round(monthlyMqls * (roi.monthlyMqlToSqlRate / 100))
  );
  const manualWonDeals = Math.max(
    0.5,
    Number((manualSqls * (roi.sqlToClosedWonRate / 100)).toFixed(1))
  );
  const monthlyClosedWonRevenue = manualWonDeals * roi.avgDealAcv;

  // Signal Quality Lift when feeding high-match SQL & Closed-Won CAPI events into bidding
  const matchRateDelta = Math.max(0, apiMatchRatePct - manualMatchRatePct);
  const projectedSqlLiftPct =
    apiMatchRatePct >= 75
      ? Math.round(Math.min(24, 6 + matchRateDelta * 0.22))
      : apiMatchRatePct >= 45
        ? Math.round(Math.min(12, matchRateDelta * 0.14))
        : 0;

  const apiSqls = Math.round(manualSqls * (1 + projectedSqlLiftPct / 100));
  const apiWonDeals = Number(
    (apiSqls * (roi.sqlToClosedWonRate / 100)).toFixed(1)
  );
  const apiMonthlyClosedRevenue = apiWonDeals * roi.avgDealAcv;

  const manualVisibleRevenueMonthly =
    monthlyClosedWonRevenue * (manualMatchRatePct / 100);
  const apiVisibleRevenueMonthly =
    apiMonthlyClosedRevenue * (apiMatchRatePct / 100);

  const annualRecoveredAttribution = Math.max(
    0,
    (apiVisibleRevenueMonthly - manualVisibleRevenueMonthly) * 12
  );

  const additionalAnnualPipeline = Math.max(
    0,
    (apiSqls - manualSqls) * roi.avgDealAcv * 12
  );
  const additionalAnnualClosedRevenue = Math.max(
    0,
    (apiMonthlyClosedRevenue - monthlyClosedWonRevenue) * 12
  );

  const manualEffectiveRoas =
    roi.monthlyAdSpend > 0
      ? Number((manualVisibleRevenueMonthly / roi.monthlyAdSpend).toFixed(2))
      : 0;
  const apiEffectiveRoas =
    roi.monthlyAdSpend > 0
      ? Number((apiVisibleRevenueMonthly / roi.monthlyAdSpend).toFixed(2))
      : 0;

  const totalAnnualEconomicImpact =
    annualAdSpendSaved + additionalAnnualClosedRevenue;

  const engagedStage = stageMetrics.find((s) => s.state === 'ENGAGED');
  const pipelineStage = stageMetrics.find((s) => s.state === 'IN_PIPELINE');

  const funnelSteps: DemandFunnelStep[] = [
    {
      id: 'target_icp',
      label: 'Target Accounts',
      sublabel: 'Audience Reach (70% match)',
      manualCount: totalAccounts,
      apiCount: totalAccounts,
      manualValueUsd: roi.monthlyAdSpend,
      apiValueUsd: roi.monthlyAdSpend,
      conversionPct: 100,
      status: 'NOMINAL',
      note: `${Math.round(totalAccounts * abmConfig.avgCommitteeSize * 0.7).toLocaleString()} reachable decision-makers`,
    },
    {
      id: 'engaged_mql',
      label: 'Engaged Leads (MQL)',
      sublabel: 'Account Interest & Forms',
      manualCount: monthlyMqls,
      apiCount: monthlyMqls,
      manualValueUsd: monthlyMqls * roi.blendedCpl,
      apiValueUsd: Math.max(0, roi.monthlyAdSpend - monthlySuppressionWasteManual),
      conversionPct: engagedStage
        ? Math.min(100, Math.round((engagedStage.accountCount / totalAccounts) * 100))
        : 32,
      status:
        engagedStage?.deliveryStatus === 'DELIVERY_BLOCKED' ? 'WARNING' : 'NOMINAL',
      note:
        engagedStage?.deliveryStatus === 'DELIVERY_BLOCKED'
          ? 'Under 300-person minimum'
          : 'Auto-moved as buyers engage',
    },
    {
      id: 'sql_pipeline',
      label: 'Sales Qualified (SQL)',
      sublabel: `Day ${Math.min(roi.salesCycleDays, 45)} Active Pipeline`,
      manualCount: manualSqls,
      apiCount: apiSqls,
      manualValueUsd: manualSqls * roi.avgDealAcv,
      apiValueUsd: apiSqls * roi.avgDealAcv,
      conversionPct: roi.monthlyMqlToSqlRate,
      status:
        pipelineStage?.deliveryStatus === 'DELIVERY_BLOCKED'
          ? 'WARNING'
          : projectedSqlLiftPct > 0
            ? 'NOMINAL'
            : 'LEAKING',
      note:
        pipelineStage?.deliveryStatus === 'DELIVERY_BLOCKED'
          ? `Only ${pipelineStage.estimatedMatchedMembers} matched (<300 min)`
          : `+${projectedSqlLiftPct}% more SQLs from revenue data`,
    },
    {
      id: 'closed_won',
      label: 'Closed-Won Deals',
      sublabel: `Day ${roi.salesCycleDays} · Auto-Excluded`,
      manualCount: manualWonDeals,
      apiCount: apiWonDeals,
      manualValueUsd: Math.round(monthlyClosedWonRevenue),
      apiValueUsd: Math.round(apiMonthlyClosedRevenue),
      conversionPct: roi.sqlToClosedWonRate,
      status: roi.apiStreamingSuppression ? 'NOMINAL' : 'LEAKING',
      note: roi.apiStreamingSuppression
        ? 'Ads stopped immediately ($0 waste)'
        : `Wasting $${Math.round(monthlySuppressionWasteManual).toLocaleString()}/mo during lag`,
    },
    {
      id: 'capi_loop',
      label: 'Credited to LinkedIn',
      sublabel: 'Revenue Attribution',
      manualCount: manualMatchRatePct,
      apiCount: apiMatchRatePct,
      manualValueUsd: Math.round(manualVisibleRevenueMonthly),
      apiValueUsd: Math.round(apiVisibleRevenueMonthly),
      conversionPct: apiMatchRatePct,
      status:
        apiMatchRatePct >= 75
          ? 'NOMINAL'
          : apiMatchRatePct >= 30
            ? 'WARNING'
            : 'LEAKING',
      note:
        apiMatchRatePct >= 75
          ? `${apiMatchRatePct}% deal match trains smarter ads`
          : 'Weak match limits ad optimization',
    },
  ];

  // 12-month cumulative projection for Recharts
  const months = [
    'M1',
    'M2',
    'M3',
    'M4',
    'M5',
    'M6',
    'M7',
    'M8',
    'M9',
    'M10',
    'M11',
    'M12',
  ];
  const monthlyProjection = months.map((month, idx) => {
    const m = idx + 1;
    // Optimization lift ramps cleanly over months 1-3 as CAPI trains bidding
    const ramp = Math.min(1, m / 3);
    const cumulativeSavings = Math.round(monthlyTotalAdWasteSaved * m);
    const cumulativeWaste = Math.round(
      (monthlySuppressionWasteManual + monthlyUnderFloorInefficiency) * m
    );
    const cumulativeRecovered = Math.round(
      (apiVisibleRevenueMonthly - manualVisibleRevenueMonthly) * m * (0.7 + 0.3 * ramp)
    );

    return {
      month,
      manualCumulativeWaste: cumulativeWaste,
      apiCumulativeSavings: cumulativeSavings,
      apiRecoveredAttribution: Math.max(0, cumulativeRecovered),
    };
  });

  return {
    monthlySuppressionWasteManual: Math.round(monthlySuppressionWasteManual),
    monthlySuppressionWasteApi: Math.round(monthlySuppressionWasteApi),
    monthlyUnderFloorInefficiency: Math.round(monthlyUnderFloorInefficiency),
    monthlyTotalAdWasteSaved: Math.round(monthlyTotalAdWasteSaved),
    annualAdSpendSaved: Math.round(annualAdSpendSaved),
    manualMatchRatePct,
    apiMatchRatePct,
    manualAttributionBlockedReason,
    monthlyClosedWonRevenue: Math.round(monthlyClosedWonRevenue),
    manualVisibleRevenueMonthly: Math.round(manualVisibleRevenueMonthly),
    apiVisibleRevenueMonthly: Math.round(apiVisibleRevenueMonthly),
    annualRecoveredAttribution: Math.round(annualRecoveredAttribution),
    projectedSqlLiftPct,
    additionalAnnualPipeline: Math.round(additionalAnnualPipeline),
    additionalAnnualClosedRevenue: Math.round(additionalAnnualClosedRevenue),
    manualEffectiveRoas,
    apiEffectiveRoas,
    totalAnnualEconomicImpact: Math.round(totalAnnualEconomicImpact),
    funnelSteps,
    monthlyProjection,
  };
}

export interface BudgetScenarioPlan {
  name: string;
  monthlyAdSpend: number;
  blendedCpl: number;
  monthlyMqlToSqlRate: number;
  sqlToClosedWonRate: number;
  crmSyncLagDays: number;
  apiStreamingSuppression: boolean;
  crmCachedClickId: boolean;
  useLeadGenFormUrn: boolean;
  includePersonalEmailHash: boolean;
}

export interface ComparisonPreset {
  id: string;
  label: string;
  description: string;
  conservative: BudgetScenarioPlan;
  aggressive: BudgetScenarioPlan;
}

export const INITIAL_CONSERVATIVE_PLAN: BudgetScenarioPlan = {
  name: 'Conservative Allocation',
  monthlyAdSpend: 20000,
  blendedCpl: 165,
  monthlyMqlToSqlRate: 21,
  sqlToClosedWonRate: 20,
  crmSyncLagDays: 7,
  apiStreamingSuppression: true,
  crmCachedClickId: true,
  useLeadGenFormUrn: false,
  includePersonalEmailHash: false,
};

export const INITIAL_AGGRESSIVE_PLAN: BudgetScenarioPlan = {
  name: 'Aggressive Allocation',
  monthlyAdSpend: 65000,
  blendedCpl: 145,
  monthlyMqlToSqlRate: 27,
  sqlToClosedWonRate: 24,
  crmSyncLagDays: 1,
  apiStreamingSuppression: true,
  crmCachedClickId: true,
  useLeadGenFormUrn: true,
  includePersonalEmailHash: true,
};

export const COMPARISON_PRESETS: ComparisonPreset[] = [
  {
    id: 'conservative_vs_aggressive',
    label: 'Conservative vs. Aggressive',
    description: '$20k/mo lean spend vs. $65k/mo full-funnel expansion',
    conservative: INITIAL_CONSERVATIVE_PLAN,
    aggressive: INITIAL_AGGRESSIVE_PLAN,
  },
  {
    id: 'manual_vs_automated_scale',
    label: 'Manual Status Quo vs. Automated Scale',
    description: '$35k/mo manual lists vs. $55k/mo automated CRM sync',
    conservative: {
      name: 'Conservative (Manual Lists)',
      monthlyAdSpend: 35000,
      blendedCpl: 175,
      monthlyMqlToSqlRate: 20,
      sqlToClosedWonRate: 20,
      crmSyncLagDays: 7,
      apiStreamingSuppression: false,
      crmCachedClickId: false,
      useLeadGenFormUrn: false,
      includePersonalEmailHash: false,
    },
    aggressive: {
      name: 'Aggressive (Full Automation)',
      monthlyAdSpend: 55000,
      blendedCpl: 148,
      monthlyMqlToSqlRate: 26,
      sqlToClosedWonRate: 23,
      crmSyncLagDays: 1,
      apiStreamingSuppression: true,
      crmCachedClickId: true,
      useLeadGenFormUrn: true,
      includePersonalEmailHash: true,
    },
  },
  {
    id: 'same_budget_efficiency',
    label: 'Same Budget: Lean vs. Full-Signal',
    description: 'Compare $35k/mo basic setup vs. $35k/mo complete attribution',
    conservative: {
      name: 'Conservative (Basic Setup)',
      monthlyAdSpend: 35000,
      blendedCpl: 165,
      monthlyMqlToSqlRate: 22,
      sqlToClosedWonRate: 21,
      crmSyncLagDays: 7,
      apiStreamingSuppression: false,
      crmCachedClickId: false,
      useLeadGenFormUrn: false,
      includePersonalEmailHash: false,
    },
    aggressive: {
      name: 'Aggressive (Full Signals)',
      monthlyAdSpend: 35000,
      blendedCpl: 150,
      monthlyMqlToSqlRate: 26,
      sqlToClosedWonRate: 23,
      crmSyncLagDays: 1,
      apiStreamingSuppression: true,
      crmCachedClickId: true,
      useLeadGenFormUrn: true,
      includePersonalEmailHash: true,
    },
  },
];

export interface EvaluatedBudgetPlan {
  plan: BudgetScenarioPlan;
  annualAdSpend: number;
  annualCreditedRevenue: number;
  annualAdSpendSaved: number;
  annualEconomicImpact: number;
  monthlySqls: number;
  monthlyWonDeals: number;
  matchRatePct: number;
  effectiveRoas: number;
  breakdown: RoiSavingsBreakdown;
}

export interface ScenarioComparisonResult {
  conservative: EvaluatedBudgetPlan;
  aggressive: EvaluatedBudgetPlan;
  deltaAnnualSpend: number;
  deltaAnnualCreditedRevenue: number;
  deltaAnnualSpendSaved: number;
  deltaAnnualEconomicImpact: number;
  deltaMonthlySqls: number;
  deltaRoas: number;
  incrementalReturnRatio: number;
  chartSeries: {
    metric: string;
    conservative: number;
    aggressive: number;
  }[];
}

function evaluateSinglePlan(
  plan: BudgetScenarioPlan,
  baseRoi: RoiSimulatorInput,
  abmConfig: AbmConfig,
  stageMetrics: StageMetrics[]
): EvaluatedBudgetPlan {
  const input: RoiSimulatorInput = {
    ...baseRoi,
    monthlyAdSpend: plan.monthlyAdSpend,
    blendedCpl: plan.blendedCpl,
    monthlyMqlToSqlRate: plan.monthlyMqlToSqlRate,
    sqlToClosedWonRate: plan.sqlToClosedWonRate,
    crmSyncLagDays: plan.crmSyncLagDays,
    apiStreamingSuppression: plan.apiStreamingSuppression,
    crmCachedClickId: plan.crmCachedClickId,
    useLeadGenFormUrn: plan.useLeadGenFormUrn,
    includePersonalEmailHash: plan.includePersonalEmailHash,
  };

  const effectiveAbmConfig: AbmConfig = {
    ...abmConfig,
    monthlyBudget: plan.monthlyAdSpend,
    mode: plan.apiStreamingSuppression ? 'API_NATIVE' : 'MANUAL_AGENCY',
  };

  const breakdown = calculateRoiAndDemandFlow(input, effectiveAbmConfig, stageMetrics);

  const sqlStep = breakdown.funnelSteps.find((s) => s.id === 'sql_pipeline');
  const wonStep = breakdown.funnelSteps.find((s) => s.id === 'closed_won');

  const usesAutomated =
    plan.apiStreamingSuppression ||
    plan.crmCachedClickId ||
    plan.useLeadGenFormUrn ||
    plan.includePersonalEmailHash;

  const annualAdSpend = plan.monthlyAdSpend * 12;
  const annualCreditedRevenue = Math.round(
    (usesAutomated
      ? breakdown.apiVisibleRevenueMonthly
      : breakdown.manualVisibleRevenueMonthly) * 12
  );
  const effectiveRoas = usesAutomated
    ? breakdown.apiEffectiveRoas
    : breakdown.manualEffectiveRoas;
  const matchRatePct = usesAutomated
    ? breakdown.apiMatchRatePct
    : breakdown.manualMatchRatePct;

  return {
    plan,
    annualAdSpend,
    annualCreditedRevenue,
    annualAdSpendSaved: breakdown.annualAdSpendSaved,
    annualEconomicImpact: breakdown.totalAnnualEconomicImpact,
    monthlySqls: usesAutomated
      ? sqlStep?.apiCount ?? 0
      : sqlStep?.manualCount ?? 0,
    monthlyWonDeals: usesAutomated
      ? wonStep?.apiCount ?? 0
      : wonStep?.manualCount ?? 0,
    matchRatePct,
    effectiveRoas,
    breakdown,
  };
}

export function compareBudgetScenarios(
  conservativePlan: BudgetScenarioPlan,
  aggressivePlan: BudgetScenarioPlan,
  baseRoi: RoiSimulatorInput,
  abmConfig: AbmConfig,
  stageMetrics: StageMetrics[]
): ScenarioComparisonResult {
  const conservative = evaluateSinglePlan(
    conservativePlan,
    baseRoi,
    abmConfig,
    stageMetrics
  );
  const aggressive = evaluateSinglePlan(
    aggressivePlan,
    baseRoi,
    abmConfig,
    stageMetrics
  );

  const deltaAnnualSpend = aggressive.annualAdSpend - conservative.annualAdSpend;
  const deltaAnnualCreditedRevenue =
    aggressive.annualCreditedRevenue - conservative.annualCreditedRevenue;
  const deltaAnnualSpendSaved =
    aggressive.annualAdSpendSaved - conservative.annualAdSpendSaved;
  const deltaAnnualEconomicImpact =
    aggressive.annualEconomicImpact - conservative.annualEconomicImpact;
  const deltaMonthlySqls = aggressive.monthlySqls - conservative.monthlySqls;
  const deltaRoas = Number(
    (aggressive.effectiveRoas - conservative.effectiveRoas).toFixed(2)
  );
  const incrementalReturnRatio =
    deltaAnnualSpend > 0
      ? Number((deltaAnnualCreditedRevenue / deltaAnnualSpend).toFixed(2))
      : 0;

  const chartSeries = [
    {
      metric: 'Annual Ad Spend',
      conservative: conservative.annualAdSpend,
      aggressive: aggressive.annualAdSpend,
    },
    {
      metric: 'Ad Spend Saved',
      conservative: conservative.annualAdSpendSaved,
      aggressive: aggressive.annualAdSpendSaved,
    },
    {
      metric: 'Credited Revenue',
      conservative: conservative.annualCreditedRevenue,
      aggressive: aggressive.annualCreditedRevenue,
    },
    {
      metric: 'Annual Impact',
      conservative: conservative.annualEconomicImpact,
      aggressive: aggressive.annualEconomicImpact,
    },
  ];

  return {
    conservative,
    aggressive,
    deltaAnnualSpend,
    deltaAnnualCreditedRevenue,
    deltaAnnualSpendSaved,
    deltaAnnualEconomicImpact,
    deltaMonthlySqls,
    deltaRoas,
    incrementalReturnRatio,
    chartSeries,
  };
}

export interface IndustryBenchmarkPreset {
  id: string;
  name: string;
  tagline: string;
  benchmarkLine: string;
  roiInput: RoiSimulatorInput;
  abmConfig: AbmConfig;
  organicThreshold: number;
  conservativePlan: BudgetScenarioPlan;
  aggressivePlan: BudgetScenarioPlan;
}

export const INDUSTRY_BENCHMARK_PRESETS: IndustryBenchmarkPreset[] = [
  {
    id: 'enterprise_saas',
    name: 'Enterprise SaaS',
    tagline: 'Long multi-stakeholder buying cycles rescued past Day 30 cookie loss.',
    benchmarkLine: '$45k/mo · $110k ACV · 145d cycle',
    roiInput: {
      monthlyAdSpend: 45000,
      avgDealAcv: 110000,
      salesCycleDays: 145,
      crmSyncLagDays: 1,
      monthlyMqlToSqlRate: 22,
      sqlToClosedWonRate: 21,
      blendedCpl: 185,
      crmCachedClickId: true,
      useLeadGenFormUrn: true,
      includePersonalEmailHash: false,
      apiStreamingSuppression: true,
    },
    abmConfig: {
      mode: 'API_NATIVE',
      engagementThreshold: 4,
      monthlyBudget: 45000,
      avgCommitteeSize: 22,
      tierCounts: { TIER_1: 24, TIER_2: 34, TIER_3: 22 },
    },
    organicThreshold: 4.5,
    conservativePlan: {
      name: 'Conservative Allocation',
      monthlyAdSpend: 25000,
      blendedCpl: 195,
      monthlyMqlToSqlRate: 20,
      sqlToClosedWonRate: 19,
      crmSyncLagDays: 7,
      apiStreamingSuppression: true,
      crmCachedClickId: true,
      useLeadGenFormUrn: false,
      includePersonalEmailHash: false,
    },
    aggressivePlan: {
      name: 'Aggressive Allocation',
      monthlyAdSpend: 75000,
      blendedCpl: 170,
      monthlyMqlToSqlRate: 25,
      sqlToClosedWonRate: 23,
      crmSyncLagDays: 1,
      apiStreamingSuppression: true,
      crmCachedClickId: true,
      useLeadGenFormUrn: true,
      includePersonalEmailHash: true,
    },
  },
  {
    id: 'high_growth_fintech',
    name: 'High-Growth Fintech',
    tagline: 'Competitive CPLs with aggressive pipeline velocity and CFO scrutiny.',
    benchmarkLine: '$60k/mo · $85k ACV · 95d cycle',
    roiInput: {
      monthlyAdSpend: 60000,
      avgDealAcv: 85000,
      salesCycleDays: 95,
      crmSyncLagDays: 1,
      monthlyMqlToSqlRate: 25,
      sqlToClosedWonRate: 24,
      blendedCpl: 195,
      crmCachedClickId: true,
      useLeadGenFormUrn: true,
      includePersonalEmailHash: true,
      apiStreamingSuppression: true,
    },
    abmConfig: {
      mode: 'API_NATIVE',
      engagementThreshold: 3,
      monthlyBudget: 60000,
      avgCommitteeSize: 18,
      tierCounts: { TIER_1: 22, TIER_2: 40, TIER_3: 34 },
    },
    organicThreshold: 5.0,
    conservativePlan: {
      name: 'Conservative Allocation',
      monthlyAdSpend: 35000,
      blendedCpl: 205,
      monthlyMqlToSqlRate: 22,
      sqlToClosedWonRate: 21,
      crmSyncLagDays: 7,
      apiStreamingSuppression: true,
      crmCachedClickId: true,
      useLeadGenFormUrn: true,
      includePersonalEmailHash: false,
    },
    aggressivePlan: {
      name: 'Aggressive Allocation',
      monthlyAdSpend: 95000,
      blendedCpl: 180,
      monthlyMqlToSqlRate: 28,
      sqlToClosedWonRate: 25,
      crmSyncLagDays: 0,
      apiStreamingSuppression: true,
      crmCachedClickId: true,
      useLeadGenFormUrn: true,
      includePersonalEmailHash: true,
    },
  },
  {
    id: 'mid_market_b2b',
    name: 'Mid-Market B2B',
    tagline: 'Higher account volume, faster 48-day sales cycles, and lower CPLs.',
    benchmarkLine: '$22k/mo · $28k ACV · 48d cycle',
    roiInput: {
      monthlyAdSpend: 22000,
      avgDealAcv: 28000,
      salesCycleDays: 48,
      crmSyncLagDays: 0,
      monthlyMqlToSqlRate: 29,
      sqlToClosedWonRate: 26,
      blendedCpl: 115,
      crmCachedClickId: true,
      useLeadGenFormUrn: true,
      includePersonalEmailHash: true,
      apiStreamingSuppression: true,
    },
    abmConfig: {
      mode: 'API_NATIVE',
      engagementThreshold: 2,
      monthlyBudget: 22000,
      avgCommitteeSize: 12,
      tierCounts: { TIER_1: 12, TIER_2: 36, TIER_3: 64 },
    },
    organicThreshold: 4.0,
    conservativePlan: {
      name: 'Conservative Allocation',
      monthlyAdSpend: 12500,
      blendedCpl: 125,
      monthlyMqlToSqlRate: 26,
      sqlToClosedWonRate: 24,
      crmSyncLagDays: 7,
      apiStreamingSuppression: true,
      crmCachedClickId: true,
      useLeadGenFormUrn: false,
      includePersonalEmailHash: false,
    },
    aggressivePlan: {
      name: 'Aggressive Allocation',
      monthlyAdSpend: 40000,
      blendedCpl: 105,
      monthlyMqlToSqlRate: 32,
      sqlToClosedWonRate: 28,
      crmSyncLagDays: 0,
      apiStreamingSuppression: true,
      crmCachedClickId: true,
      useLeadGenFormUrn: true,
      includePersonalEmailHash: true,
    },
  },
  {
    id: 'cybersecurity_infra',
    name: 'Cybersecurity & Infra',
    tagline: 'Large CISO buying committees and 6-month enterprise procurement.',
    benchmarkLine: '$75k/mo · $150k ACV · 185d cycle',
    roiInput: {
      monthlyAdSpend: 75000,
      avgDealAcv: 150000,
      salesCycleDays: 185,
      crmSyncLagDays: 1,
      monthlyMqlToSqlRate: 19,
      sqlToClosedWonRate: 20,
      blendedCpl: 220,
      crmCachedClickId: true,
      useLeadGenFormUrn: true,
      includePersonalEmailHash: true,
      apiStreamingSuppression: true,
    },
    abmConfig: {
      mode: 'API_NATIVE',
      engagementThreshold: 5,
      monthlyBudget: 75000,
      avgCommitteeSize: 26,
      tierCounts: { TIER_1: 30, TIER_2: 28, TIER_3: 16 },
    },
    organicThreshold: 4.8,
    conservativePlan: {
      name: 'Conservative Allocation',
      monthlyAdSpend: 45000,
      blendedCpl: 235,
      monthlyMqlToSqlRate: 17,
      sqlToClosedWonRate: 18,
      crmSyncLagDays: 7,
      apiStreamingSuppression: true,
      crmCachedClickId: true,
      useLeadGenFormUrn: false,
      includePersonalEmailHash: false,
    },
    aggressivePlan: {
      name: 'Aggressive Allocation',
      monthlyAdSpend: 115000,
      blendedCpl: 205,
      monthlyMqlToSqlRate: 22,
      sqlToClosedWonRate: 22,
      crmSyncLagDays: 1,
      apiStreamingSuppression: true,
      crmCachedClickId: true,
      useLeadGenFormUrn: true,
      includePersonalEmailHash: true,
    },
  },
  {
    id: 'industrial_services',
    name: 'B2B Industrial & Services',
    tagline: 'Traditional manual weekly spreadsheets leaking budget on closed deals.',
    benchmarkLine: '$18k/mo · $48k ACV · 120d cycle',
    roiInput: {
      monthlyAdSpend: 18000,
      avgDealAcv: 48000,
      salesCycleDays: 120,
      crmSyncLagDays: 7,
      monthlyMqlToSqlRate: 20,
      sqlToClosedWonRate: 22,
      blendedCpl: 140,
      crmCachedClickId: false,
      useLeadGenFormUrn: false,
      includePersonalEmailHash: false,
      apiStreamingSuppression: false,
    },
    abmConfig: {
      mode: 'MANUAL_AGENCY',
      engagementThreshold: 3,
      monthlyBudget: 18000,
      avgCommitteeSize: 14,
      tierCounts: { TIER_1: 12, TIER_2: 28, TIER_3: 42 },
    },
    organicThreshold: 3.8,
    conservativePlan: {
      name: 'Conservative (Manual Lists)',
      monthlyAdSpend: 18000,
      blendedCpl: 145,
      monthlyMqlToSqlRate: 19,
      sqlToClosedWonRate: 21,
      crmSyncLagDays: 7,
      apiStreamingSuppression: false,
      crmCachedClickId: false,
      useLeadGenFormUrn: false,
      includePersonalEmailHash: false,
    },
    aggressivePlan: {
      name: 'Aggressive (Automated CRM)',
      monthlyAdSpend: 35000,
      blendedCpl: 125,
      monthlyMqlToSqlRate: 24,
      sqlToClosedWonRate: 24,
      crmSyncLagDays: 1,
      apiStreamingSuppression: true,
      crmCachedClickId: true,
      useLeadGenFormUrn: true,
      includePersonalEmailHash: true,
    },
  },
];


