/**
 * Monthly media math for the playground.
 * CPM, CTR, and click-to-lead defaults are published B2B benchmarks, not LinkedIn facts.
 * Lead-to-MQL, MQL-to-SQL, win rate, and non-ICP share are the visitor's planning assumptions.
 * The 300-member pause, the 90-day upload cutoff, and the credit window are LinkedIn rules
 * applied the same way as the funnel: lag > 90 is rejected; a cycle longer than the window is uncredited.
 */

export interface SpendKnobs {
  /** Dollars per thousand impressions. */
  cpm: number;
  /** Click-through rate in percent, so 0.67 means 0.67%. */
  ctrPct: number;
  /** Share of clicks that complete a Lead Gen Form, in percent. */
  leadFormPct: number;
  /** Share of the budget aimed outside the ICP, in percent. */
  nonIcpPct: number;
  /** Share of leads marketing accepts as MQLs, in percent. */
  leadToMqlPct: number;
}

export const DEFAULT_SPEND_KNOBS: SpendKnobs = {
  cpm: 63,
  ctrPct: 0.67,
  leadFormPct: 5.9,
  nonIcpPct: 20,
  leadToMqlPct: 40,
};

export const BENCHMARK_NOTES = {
  cpm: 'Default $63 is Metadata’s 2025 spend-weighted LinkedIn CPM of $63.19 across 138 B2B advertisers. NAV43’s May 2025 SaaS and tech median is $38. Neither number is a LinkedIn rate card.',
  ctr: 'Default 0.67% is Metadata’s 2025 LinkedIn CTR. Abe’s 2023–June 2025 B2B median is about 0.66%, with a published low-to-high range of about 0.46% to 1.07%.',
  leadForm:
    'Default 5.9% of clicks becoming a lead is Metadata’s 2025 click-to-lead rate. NAV43 describes lead-form conversion around 6–10% for SaaS lead-gen campaigns, and landing pages around 3–5%.',
  cpl: 'Metadata’s 2025 spend-weighted cost per lead is $202. The median advertiser in that set paid $376. This chain computes your CPL from spend and leads. It does not force either benchmark.',
  sources:
    'Sources: Metadata, “LinkedIn Ads Cost for B2B in 2026” (metadata.io/linkedin-ads-cost-b2b), 138 advertisers, calendar 2025. NAV43, “2025 LinkedIn Ads Benchmarks,” 27 May 2025. Abe, “LinkedIn advertising benchmarks for B2B,” campaigns from 2023 through June 2025.',
} as const;

export interface SpendChainInput {
  monthlyBudget: number;
  cpm: number;
  /** Fraction, 0.0067 for 0.67%. */
  ctr: number;
  leadFormRate: number;
  nonIcpShare: number;
  /** Fraction of matched people sitting on lists LinkedIn will not run. */
  pausedMemberShare: number;
  leadToMqlRate: number;
  mqlToSqlRate: number;
  sqlToWonRate: number;
  acv: number;
  salesCycleDays: number;
  uploadLagDays: number;
  postClickWindowDays: number;
  manualMonthlyWaste: number;
  liveSync: boolean;
}

export interface ChainStep {
  id: string;
  title: string;
  value: number;
  unit: 'usd' | 'count' | 'people';
  formula: string;
  assumption: string;
  kind: 'input' | 'estimate' | 'rule';
  leakLabel?: string;
  leakValue?: number;
}

export interface SpendChainResult {
  nonIcpWaste: number;
  pausedWaste: number;
  mediaBudget: number;
  impressions: number;
  engagedMembers: number;
  leads: number;
  impliedCpl: number;
  mqls: number;
  sqls: number;
  opportunities: number;
  pipelineDollars: number;
  closedWonDollars: number;
  creditedRevenue: number;
  uploadRejected: boolean;
  outsideWindow: boolean;
  suppressionWaste: number;
  steps: ChainStep[];
}

export interface StrategyLesson {
  id: string;
  title: string;
  body: string;
}

export interface MistakeRow {
  id: string;
  mistake: string;
  fix: string;
  happening: boolean;
  now: string;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function round(value: number): number {
  return Math.round(value);
}

export function sanitizeSpendKnobs(raw: Partial<SpendKnobs> | null | undefined): SpendKnobs {
  return {
    cpm: round(clamp(raw?.cpm ?? DEFAULT_SPEND_KNOBS.cpm, 20, 150)),
    ctrPct: Math.round(clamp(raw?.ctrPct ?? DEFAULT_SPEND_KNOBS.ctrPct, 0.2, 2) * 100) / 100,
    leadFormPct: Math.round(clamp(raw?.leadFormPct ?? DEFAULT_SPEND_KNOBS.leadFormPct, 1, 15) * 10) / 10,
    nonIcpPct: round(clamp(raw?.nonIcpPct ?? DEFAULT_SPEND_KNOBS.nonIcpPct, 0, 60)),
    leadToMqlPct: round(clamp(raw?.leadToMqlPct ?? DEFAULT_SPEND_KNOBS.leadToMqlPct, 5, 90)),
  };
}

export function pausedMemberShare(
  stages: { estimatedMatchedMembers: number; deliveryStatus: string }[]
): number {
  const total = stages.reduce((sum, stage) => sum + stage.estimatedMatchedMembers, 0);
  if (total <= 0) return 0;
  const blocked = stages
    .filter((stage) => stage.deliveryStatus === 'DELIVERY_BLOCKED')
    .reduce((sum, stage) => sum + stage.estimatedMatchedMembers, 0);
  return blocked / total;
}

export function buildSpendChain(input: SpendChainInput): SpendChainResult {
  const budget = Math.max(0, input.monthlyBudget);
  const cpm = clamp(input.cpm, 1, 500);
  const ctr = clamp(input.ctr, 0, 0.2);
  const leadFormRate = clamp(input.leadFormRate, 0, 1);
  const nonIcpShare = clamp(input.nonIcpShare, 0, 1);
  const pausedShare = clamp(input.pausedMemberShare, 0, 1);
  const leadToMql = clamp(input.leadToMqlRate, 0, 1);
  const mqlToSql = clamp(input.mqlToSqlRate, 0, 1);
  const sqlToWon = clamp(input.sqlToWonRate, 0, 1);
  const acv = Math.max(0, input.acv);

  const nonIcpWaste = round(budget * nonIcpShare);
  const afterIcp = Math.max(0, budget - nonIcpWaste);
  const pausedWaste = round(afterIcp * pausedShare);
  const mediaBudget = Math.max(0, afterIcp - pausedWaste);
  const impressions = round((mediaBudget / cpm) * 1000);
  const engagedMembers = round(impressions * ctr);
  const leads = round(engagedMembers * leadFormRate);
  const impliedCpl = leads > 0 ? round(mediaBudget / leads) : 0;
  const mqls = round(leads * leadToMql);
  const sqls = round(mqls * mqlToSql);
  const opportunities = sqls;
  const pipelineDollars = round(opportunities * acv);
  const closedWonDollars = round(opportunities * sqlToWon * acv);
  const uploadRejected = input.uploadLagDays > 90;
  const outsideWindow = !uploadRejected && input.salesCycleDays > input.postClickWindowDays;
  const creditedRevenue = uploadRejected || outsideWindow ? 0 : closedWonDollars;
  const suppressionWaste = input.liveSync ? 0 : round(Math.max(0, input.manualMonthlyWaste));

  const steps: ChainStep[] = [
    {
      id: 'budget',
      title: 'Monthly budget',
      value: budget,
      unit: 'usd',
      formula: 'The LinkedIn media budget you set for the month.',
      assumption: 'Agency fees and other channels are outside this chain.',
      kind: 'input',
      leakLabel: nonIcpWaste > 0 ? 'Outside the ICP' : undefined,
      leakValue: nonIcpWaste > 0 ? nonIcpWaste : undefined,
    },
    {
      id: 'impressions',
      title: 'Impressions',
      value: impressions,
      unit: 'count',
      formula: 'Impressions = media budget ÷ CPM × 1,000. Media budget is what remains after the ICP leak and the paused-list leak.',
      assumption: BENCHMARK_NOTES.cpm,
      kind: 'estimate',
      leakLabel: pausedWaste > 0 ? 'Paused lists' : undefined,
      leakValue: pausedWaste > 0 ? pausedWaste : undefined,
    },
    {
      id: 'engaged',
      title: 'Engaged members',
      value: engagedMembers,
      unit: 'people',
      formula: 'Engaged members = impressions × CTR. A click is the engagement this chain counts.',
      assumption: BENCHMARK_NOTES.ctr,
      kind: 'estimate',
    },
    {
      id: 'leads',
      title: 'Leads',
      value: leads,
      unit: 'count',
      formula: 'Leads = engaged members × Lead Gen Form rate. Implied CPL = media budget ÷ leads.',
      assumption: `${BENCHMARK_NOTES.leadForm} ${BENCHMARK_NOTES.cpl}`,
      kind: 'estimate',
    },
    {
      id: 'pipeline',
      title: 'Pipeline',
      value: pipelineDollars,
      unit: 'usd',
      formula:
        'MQLs = leads × your lead-to-MQL rate. SQLs = MQLs × your MQL-to-SQL rate. This chain treats each SQL as one opportunity. Pipeline $ = opportunities × average deal.',
      assumption:
        'LinkedIn does not publish lead-to-MQL, MQL-to-SQL, or win rates. Those sliders are your planning assumptions. Pipeline here is sourced-style: it follows the rates you set. Influenced pipeline, deals that saw an ad but are not last-touch credited, is not given a dollar figure.',
      kind: 'estimate',
    },
    {
      id: 'credited',
      title: 'Credited revenue',
      value: creditedRevenue,
      unit: 'usd',
      formula:
        'Closed-won = opportunities × your win rate × average deal. Credited revenue equals closed-won only when the upload is 90 days old or newer and the sales cycle fits inside the credit window.',
      assumption:
        'The 90-day cutoff is a LinkedIn rule: a conversion older than 90 days is rejected. The credit window is a LinkedIn rule on the conversion: a longer cycle is accepted and then left uncredited. A weekly file’s leftover spend on closed accounts is a planning estimate from the audience model.',
      kind: 'rule',
      leakLabel: uploadRejected
        ? 'Upload rejected'
        : outsideWindow
          ? 'Outside the credit window'
          : suppressionWaste > 0
            ? 'Still spending on closed accounts'
            : undefined,
      leakValue: uploadRejected ? closedWonDollars : outsideWindow ? closedWonDollars : suppressionWaste > 0 ? suppressionWaste : undefined,
    },
  ];

  return {
    nonIcpWaste,
    pausedWaste,
    mediaBudget,
    impressions,
    engagedMembers,
    leads,
    impliedCpl,
    mqls,
    sqls,
    opportunities,
    pipelineDollars,
    closedWonDollars,
    creditedRevenue,
    uploadRejected,
    outsideWindow,
    suppressionWaste,
    steps,
  };
}

export function strategyLessons(result: SpendChainResult): StrategyLesson[] {
  const lessons: StrategyLesson[] = [];
  if (result.nonIcpWaste > 0) {
    lessons.push({
      id: 'icp',
      title: 'Strategy lesson: spend outside the ICP never had a buyer',
      body: `About ${result.nonIcpWaste.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })} of this month sits on companies that are not the ICP. That share is your assumption, not a LinkedIn measurement. A target-account list is how you stop paying for the rest of the feed.`,
    });
  }
  if (result.pausedWaste > 0) {
    lessons.push({
      id: 'floor',
      title: 'Strategy lesson: a list under 300 people does not spend, and does not teach',
      body: `About ${result.pausedWaste.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })} is parked on lists LinkedIn will not run. The 300-member minimum is a LinkedIn rule. The people count that trips it is a planning estimate (accounts × committee × a 70% match rate).`,
    });
  }
  if (result.uploadRejected) {
    lessons.push({
      id: 'lag',
      title: 'Strategy lesson: a 90-day upload lag kills attribution',
      body: 'LinkedIn rejects a conversion whose event is older than 90 days. The deal can be real in the CRM and still never enter reporting. Shorten the lag. Lengthening the credit window does not rescue a rejected upload.',
    });
  } else if (result.outsideWindow) {
    lessons.push({
      id: 'window',
      title: 'Strategy lesson: a short credit window hides a long B2B cycle',
      body: 'The upload can succeed and the deal can still be uncredited when the sales cycle is longer than the click window. Campaign Manager starts at 90 days after a click and 90 after a view. This planner starts at the API default, 30 days after a click and 7 after a view. A cycle past 90 days, or an API rule left at 30, still hides a long B2B deal. 180 and 365 days are a LinkedIn rule for a qualified lead or a purchase.',
    });
  }
  if (result.suppressionWaste > 0) {
    lessons.push({
      id: 'suppress',
      title: 'Strategy lesson: suppressing customers stops a weekly leak',
      body: `A weekly file leaves closed and disqualified accounts in market until the next upload. This model estimates that leftover at ${result.suppressionWaste.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })} this month. Live CRM sync takes them out as the stage changes. The dollar figure is a planning estimate. The delay is the manual process.`,
    });
  }
  if (result.creditedRevenue > 0 && lessons.length === 0) {
    lessons.push({
      id: 'clear',
      title: 'Strategy lesson: the loop is closed on this plan',
      body: 'The upload is inside 90 days, the credit window covers the cycle, and lists update from the CRM. Credited revenue can move with the rates you set. Those rates are still assumptions.',
    });
  }
  return lessons;
}

export function mistakeRows(result: SpendChainResult, pausedShare: number): MistakeRow[] {
  return [
    {
      id: 'icp',
      mistake: 'Paying for people who were never the buyer',
      fix: 'Shrink the share of budget outside the ICP, or build the target account list tighter.',
      happening: result.nonIcpWaste > 0,
      now:
        result.nonIcpWaste > 0
          ? `${result.nonIcpWaste.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })} is outside the ICP this month.`
          : 'This plan puts the whole budget on the ICP.',
    },
    {
      id: 'floor',
      mistake: 'Building a list LinkedIn will not run',
      fix: 'Add accounts or raise the committee until each list you need has 300 matched people. The 300 is a rule. The count is an estimate.',
      happening: pausedShare > 0,
      now:
        pausedShare > 0
          ? `${Math.round(pausedShare * 100)}% of matched people sit on a paused list.`
          : 'Every list in this plan is large enough to run or to exclude.',
    },
    {
      id: 'file',
      mistake: 'Leaving customers in the audience for a week',
      fix: 'Update the audience from the CRM when a deal closes or is disqualified.',
      happening: result.suppressionWaste > 0,
      now:
        result.suppressionWaste > 0
          ? `The weekly file is still spending about ${result.suppressionWaste.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })} a month on closed accounts.`
          : 'Live sync removes closed accounts as the CRM changes.',
    },
    {
      id: 'lag',
      mistake: 'Uploading the CRM after 90 days',
      fix: 'Send the conversion while it is 90 days old or newer. A longer credit window does not override the cutoff.',
      happening: result.uploadRejected,
      now: result.uploadRejected
        ? 'This upload is rejected. Closed-won dollars are not credited.'
        : 'This upload is inside the 90-day cutoff.',
    },
    {
      id: 'window',
      mistake: 'Judging a long cycle with a short click window',
      fix: 'Set the credit window at least as long as the sales cycle, on a conversion type that allows it.',
      happening: result.outsideWindow,
      now: result.outsideWindow
        ? 'The cycle is longer than the window, so the deal is accepted and not credited.'
        : result.uploadRejected
          ? 'Fix the upload first. The window is only checked after LinkedIn accepts the event.'
          : 'The credit window covers this sales cycle.',
    },
  ];
}
