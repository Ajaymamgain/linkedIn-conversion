import type {
  AbmConfig,
  CapiSimulationInput,
  CapiSimulationResult,
  StageMetrics,
  WastedSpendReport,
} from './types';
import type { RoiSavingsBreakdown } from './engine/roiEngine';

export interface StrategyRecommendation {
  tone: 'warning' | 'good';
  title: string;
  detail: string;
}

export interface StrategyOutcomes {
  monthlySpend: number;
  reachablePeople: number;
  annualPipeline: number;
  annualWasteAvoided: number;
  weeklyWasteIfManual: number;
  roas: number;
  attributionCoveragePct: number;
}

export type OperatingScenario = 'live' | 'weekly' | 'late';

export function operatingScenario(input: {
  mode: AbmConfig['mode'];
  uploadLagDays: number;
}): OperatingScenario {
  if (input.uploadLagDays > 90) return 'late';
  if (input.mode === 'MANUAL_AGENCY') return 'weekly';
  return 'live';
}

export function formatUsd(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function summarizeOutcomes(
  config: AbmConfig,
  metrics: StageMetrics[],
  roi: RoiSavingsBreakdown,
  waste: WastedSpendReport
): StrategyOutcomes {
  const reachablePeople = metrics
    .filter((stage) => stage.deliveryStatus === 'ACTIVE')
    .reduce((sum, stage) => sum + stage.estimatedMatchedMembers, 0);

  return {
    monthlySpend: config.monthlyBudget,
    reachablePeople,
    annualPipeline: roi.additionalAnnualPipeline,
    annualWasteAvoided: roi.annualAdSpendSaved,
    weeklyWasteIfManual: waste.manualWeeklyWaste,
    roas: config.mode === 'API_NATIVE' ? roi.apiEffectiveRoas : roi.manualEffectiveRoas,
    attributionCoveragePct:
      config.mode === 'API_NATIVE' ? roi.apiMatchRatePct : roi.manualMatchRatePct,
  };
}

export function explainAttribution(
  input: CapiSimulationInput,
  result: CapiSimulationResult
): { headline: string; detail: string; fix: string } {
  if (result.status === 'REJECTED_90D_UPLOAD_LIMIT') {
    return {
      headline: 'This deal will not be credited',
      detail: `Deals that sit more than 90 days before a CRM upload will not be credited. This plan waits ${input.uploadLagDays} days. LinkedIn rejects an upload that old, even when the original click is still inside the credit window.`,
      fix: 'Upload the deal within 90 days of when it happened. A quarterly spreadsheet that slips past day 90 is the usual cause.',
    };
  }
  if (result.status === 'ACCEPTED_OUTSIDE_WINDOW') {
    return {
      headline: 'Saved, but outside the credit window',
      detail: `The deal is on day ${input.daysSinceTouchpoint}. The credit window is ${result.applicableLookbackDays} days, so LinkedIn keeps the upload and does not credit the ads.`,
      fix: 'Lengthen the credit window if this milestone allows it, or send an earlier milestone such as a qualified lead. Campaign Manager starts at 90 days after a click. This planner starts at the API default of 30. A longer window is a setting, not an automatic one.',
    };
  }
  if (result.status === 'ACCEPTED_DEDUPLICATED') {
    return {
      headline: 'Counted once',
      detail:
        'The website tag and the CRM sent the same event. LinkedIn stores the second copy and counts the deal once.',
      fix: 'Keep both signals. The duplicate does not inflate results.',
    };
  }
  if (result.status === 'ACCEPTED_LOW_MATCH') {
    return {
      headline: 'Saved, and few of these buyers are likely to match',
      detail: `LinkedIn will keep this upload. The planning estimate is about ${result.estimatedMatchProbability}% match, because a work email alone often is not the email on the LinkedIn profile. That percentage is this simulator’s estimate, not a LinkedIn score.`,
      fix: 'Add a personal email, a saved click ID, or a Lead Gen Form so more of the buying committee can match.',
    };
  }
  return {
    headline: 'LinkedIn can credit this deal',
    detail: `The deal is on day ${input.daysSinceTouchpoint}, inside a ${result.applicableLookbackDays}-day credit window, and the buyer details are strong enough to match. The match rate on this page is a planning estimate.`,
    fix: 'Keep the click ID in the CRM so a 30-day cookie is not the only link back to the ad.',
  };
}

export function buildStrategyRecommendations(
  config: AbmConfig,
  metrics: StageMetrics[],
  capiInput: CapiSimulationInput,
  capi: CapiSimulationResult,
  waste: WastedSpendReport
): StrategyRecommendation[] {
  const notes: StrategyRecommendation[] = [];

  for (const stage of metrics) {
    if (stage.deliveryStatus !== 'DELIVERY_BLOCKED') continue;
    if (stage.state === 'SUPPRESSED') {
      notes.push({
        tone: 'warning',
        title: 'Your exclusion list is too small to run',
        detail: `LinkedIn will not suppress closed accounts until 300 people match. This plan estimates ${stage.estimatedMatchedMembers.toLocaleString()} people, so add ${stage.deficitToFloor.toLocaleString()} more contacts. The people count is a planning estimate (70% of the buying committee), not a LinkedIn guarantee.`,
      });
    } else {
      notes.push({
        tone: 'warning',
        title: `${stage.label} is too small to advertise`,
        detail: `LinkedIn needs 300 matched people before this audience can run. The estimate is ${stage.estimatedMatchedMembers.toLocaleString()} people. Add ${stage.deficitToFloor.toLocaleString()} more, combine the list with another stage, or widen the account list.`,
      });
    }
  }

  if (capiInput.uploadLagDays > 90) {
    notes.push({
      tone: 'warning',
      title: 'Deals uploaded this late will not be credited',
      detail: `LinkedIn rejects a conversion that happened more than 90 days ago. This plan waits ${capiInput.uploadLagDays} days to upload. Send the deal within 90 days of when it happened. A quarterly spreadsheet that slips past day 90 is rejected even when the original click is still inside the credit window.`,
    });
  } else if (capiInput.daysSinceTouchpoint > capi.applicableLookbackDays) {
    notes.push({
      tone: 'warning',
      title: 'The credit window is shorter than the sales cycle',
      detail: `The deal is on day ${capiInput.daysSinceTouchpoint}. The credit window is ${capi.applicableLookbackDays} days, so LinkedIn will keep the upload and will not credit the ads. Lengthen the window where this milestone allows it, or send an earlier milestone such as a qualified lead. The window is a setting you choose. It is not applied automatically.`,
    });
  }

  if (capiInput.daysSinceTouchpoint > 30 && !capiInput.crmCachedLiFatId) {
    notes.push({
      tone: 'warning',
      title: 'Save the click ID before the 30-day cookie expires',
      detail:
        'LinkedIn’s click cookie lasts 30 days. If you store that click ID in the CRM, LinkedIn can still match it for up to a year. That stored ID is separate from the credit window on the conversion.',
    });
  }

  if (config.mode === 'MANUAL_AGENCY') {
    notes.push({
      tone: 'warning',
      title: 'Closed accounts keep seeing ads until the next list upload',
      detail: `A weekly list leaves about ${formatUsd(waste.manualWeeklyWaste)} on closed or disqualified accounts each week. That dollar figure is a planning estimate. A live CRM sync stops the spend as soon as the deal closes.`,
    });
  }

  if (notes.length === 0) {
    notes.push({
      tone: 'good',
      title: 'The audiences that can run are large enough',
      detail:
        'Every list LinkedIn would use is at or above 300 matched people, and this deal falls inside the credit window. Match rates and dollar figures on this page remain planning estimates.',
    });
  }

  return notes;
}

export function formatStrategySummary(input: {
  industryName: string;
  config: AbmConfig;
  metrics: StageMetrics[];
  capiInput: CapiSimulationInput;
  capi: CapiSimulationResult;
  waste: WastedSpendReport;
  roi: RoiSavingsBreakdown;
}): string {
  const outcomes = summarizeOutcomes(input.config, input.metrics, input.roi, input.waste);
  const notes = buildStrategyRecommendations(
    input.config,
    input.metrics,
    input.capiInput,
    input.capi,
    input.waste
  );
  const lists = input.metrics
    .map((stage) => {
      const state =
        stage.deliveryStatus === 'DELIVERY_BLOCKED'
          ? `too small — add ${stage.deficitToFloor.toLocaleString()} people`
          : stage.deliveryStatus === 'EXCLUDED'
            ? 'large enough to exclude'
            : 'large enough to run';
      return `- ${stage.label}: ${stage.accountCount.toLocaleString()} accounts, about ${stage.estimatedMatchedMembers.toLocaleString()} people (${state})`;
    })
    .join('\n');

  return `# LinkedIn ABM plan

${input.industryName}
Exported ${new Date().toISOString().slice(0, 10)}

This is a planning summary. It is not sent to LinkedIn.

## Outcomes

- Monthly ad budget: ${formatUsd(outcomes.monthlySpend)} (your input)
- People you can reach now: ${outcomes.reachablePeople.toLocaleString()} (planning estimate)
- Extra annual pipeline if the CRM stays in sync: ${formatUsd(outcomes.annualPipeline)} (planning estimate)
- Annual waste avoided with a live CRM sync: ${formatUsd(outcomes.annualWasteAvoided)} (planning estimate)
- Weekly waste if lists stay manual: ${formatUsd(outcomes.weeklyWasteIfManual)} (planning estimate)
- Return on ad spend in this model: ${outcomes.roas.toFixed(2)}x (planning estimate)
- Share of closed deals this model expects LinkedIn to match: ${outcomes.attributionCoveragePct}% (planning estimate)

## What to do next

${notes.map((note) => `- ${note.title}. ${note.detail}`).join('\n')}

## Audiences

Company lists, contact lists, and website visitor lists all need 300 matched people before LinkedIn will use them. That 300 is a LinkedIn rule. The people counts below assume 70% of the buying committee matches, which is a planning estimate.

${lists}

Website visitors are a separate list. This plan does not count site traffic. The visitor list also needs 300 people before retargeting can run.

## How updates reach LinkedIn

${
  input.config.mode === 'API_NATIVE'
    ? 'Accounts update as the CRM changes, so closed accounts can come out of market without waiting for a weekly file.'
    : 'Account changes wait for a weekly file. Closed accounts can keep seeing ads during that gap.'
}

## Credit for closed deals

- Days from click to this milestone: ${input.capiInput.daysSinceTouchpoint}
- Days until the CRM upload: ${input.capiInput.uploadLagDays}
- Credit window: ${input.capi.applicableLookbackDays} days
- LinkedIn’s upload limit: a conversion older than 90 days is rejected
- Click cookie: 30 days, unless the click ID is saved in the CRM (then the mapping can last a year)

${explainAttribution(input.capiInput, input.capi).detail}

${explainAttribution(input.capiInput, input.capi).fix}
`;
}
