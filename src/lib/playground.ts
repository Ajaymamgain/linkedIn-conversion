import type { AbmConfig, ArchitectureMode, CapiSimulationInput, ConversionType, TargetAccount } from './types';
import { INITIAL_TARGET_ACCOUNTS } from './mockData';
import { INDUSTRY_BENCHMARK_PRESETS, type RoiSimulatorInput } from './engine/roiEngine';
import { calculateStageMetrics } from './engine/abmEngine';
import { allowedPostClickWindows, clampPostClickWindow } from './engine/constants';
import { sanitizeSpendKnobs, type SpendKnobs } from './spendChain';

/** Sample account dollars in the story were written against the Enterprise SaaS deal size. */
export const SAMPLE_ACV = 110_000;

const LIMITS = {
  acv: [5_000, 500_000],
  cycle: [14, 365],
  budget: [5_000, 200_000],
  accounts: [12, 500],
  committee: [4, 40],
  threshold: [1, 10],
  lag: [0, 120],
} as const;

export interface ProspectProfile {
  company: string;
  industryId: string;
  acv: number;
  salesCycleDays: number;
  monthlyBudget: number;
  targetAccounts: number;
  committeeSize: number;
}

export type ChallengeId = 'leaky' | 'rescue';

export interface PlayShare {
  v: 1;
  company: string;
  industryId: string;
  acv: number;
  cycle: number;
  budget: number;
  accounts: number;
  committee: number;
  mode: ArchitectureMode;
  threshold: number;
  lag: number;
  window: number;
  challenge: ChallengeId | null;
  cpm: number;
  ctrPct: number;
  leadFormPct: number;
  nonIcpPct: number;
  leadToMqlPct: number;
}

export interface PersonalizedPlan {
  profile: ProspectProfile;
  accounts: TargetAccount[];
  abmConfig: AbmConfig;
  roiInput: RoiSimulatorInput;
  capiInput: CapiSimulationInput;
}

export interface ScoreCheck {
  id: string;
  label: string;
  passed: boolean;
  points: number;
  max: number;
  hint: string;
}

export interface PlanScore {
  points: number;
  max: number;
  title: string;
  checks: ScoreCheck[];
}

export interface ScoreFacts {
  mode: ArchitectureMode;
  uploadLagDays: number;
  salesCycleDays: number;
  postClickWindowDays: number;
  inPipelineBlocked: boolean;
  exclusionBlocked: boolean;
  challengeId: ChallengeId | null;
}

export type AgentMoveId = 'live_sync' | 'shorten_lag' | 'cover_cycle' | 'clear_floor';

export interface AgentMove {
  id: AgentMoveId;
  title: string;
  detail: string;
  why: string;
  applyLabel: string;
}

export interface MoveApplication {
  mode?: ArchitectureMode;
  uploadLagDays?: number;
  postClickWindowDays?: number;
  committeeSize?: number;
  tierCounts?: AbmConfig['tierCounts'];
  targetAccounts?: number;
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function cleanCompany(value: string): string {
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 60);
  return cleaned.length > 0 ? cleaned : 'Your company';
}

function knownIndustry(id: string): string {
  return INDUSTRY_BENCHMARK_PRESETS.some((preset) => preset.id === id) ? id : 'enterprise_saas';
}

export function profileFromIndustry(industryId: string, company = 'Your company'): ProspectProfile {
  const preset =
    INDUSTRY_BENCHMARK_PRESETS.find((item) => item.id === knownIndustry(industryId)) ??
    INDUSTRY_BENCHMARK_PRESETS[0];
  const accounts =
    preset.abmConfig.tierCounts.TIER_1 +
    preset.abmConfig.tierCounts.TIER_2 +
    preset.abmConfig.tierCounts.TIER_3;
  return sanitizeProfile({
    company,
    industryId: preset.id,
    acv: preset.roiInput.avgDealAcv,
    salesCycleDays: preset.roiInput.salesCycleDays,
    monthlyBudget: preset.roiInput.monthlyAdSpend,
    targetAccounts: accounts,
    committeeSize: preset.abmConfig.avgCommitteeSize,
  });
}

export function defaultProspect(): ProspectProfile {
  return profileFromIndustry('enterprise_saas', 'Your company');
}

export function sanitizeProfile(profile: ProspectProfile): ProspectProfile {
  return {
    company: cleanCompany(profile.company ?? ''),
    industryId: knownIndustry(profile.industryId),
    acv: clampInt(profile.acv, LIMITS.acv[0], LIMITS.acv[1]),
    salesCycleDays: clampInt(profile.salesCycleDays, LIMITS.cycle[0], LIMITS.cycle[1]),
    monthlyBudget: clampInt(profile.monthlyBudget, LIMITS.budget[0], LIMITS.budget[1]),
    targetAccounts: clampInt(profile.targetAccounts, LIMITS.accounts[0], LIMITS.accounts[1]),
    committeeSize: clampInt(profile.committeeSize, LIMITS.committee[0], LIMITS.committee[1]),
  };
}

export function splitAccountTiers(total: number): AbmConfig['tierCounts'] {
  const n = clampInt(total, LIMITS.accounts[0], LIMITS.accounts[1]);
  let tier1 = Math.max(1, Math.round(n * 0.3));
  let tier2 = Math.max(1, Math.round(n * 0.42));
  let tier3 = n - tier1 - tier2;
  if (tier3 < 1) {
    const deficit = 1 - tier3;
    if (tier2 - deficit >= 1) tier2 -= deficit;
    else tier1 = Math.max(1, tier1 - (deficit - (tier2 - 1)));
    tier3 = n - tier1 - tier2;
  }
  return { TIER_1: tier1, TIER_2: tier2, TIER_3: tier3 };
}

export function scaledDealValue(sampleDeal: number, acv: number): number {
  const safeAcv = clampInt(acv, LIMITS.acv[0], LIMITS.acv[1]);
  return Math.max(0, Math.round(sampleDeal * (safeAcv / SAMPLE_ACV)));
}

export function personalize(input: {
  accounts: TargetAccount[];
  abmConfig: AbmConfig;
  roiInput: RoiSimulatorInput;
  capiInput: CapiSimulationInput;
  profile: ProspectProfile;
}): PersonalizedPlan {
  const profile = sanitizeProfile(input.profile);
  const tierCounts = splitAccountTiers(profile.targetAccounts);
  const sampleById = new Map(INITIAL_TARGET_ACCOUNTS.map((account) => [account.id, account.dealValue]));
  return {
    profile,
    abmConfig: {
      ...input.abmConfig,
      monthlyBudget: profile.monthlyBudget,
      avgCommitteeSize: profile.committeeSize,
      tierCounts,
    },
    roiInput: {
      ...input.roiInput,
      monthlyAdSpend: profile.monthlyBudget,
      avgDealAcv: profile.acv,
      salesCycleDays: profile.salesCycleDays,
    },
    capiInput: {
      ...input.capiInput,
      daysSinceTouchpoint: profile.salesCycleDays,
      conversionValue: profile.acv,
    },
    accounts: input.accounts.map((account) => ({
      ...account,
      dealValue: scaledDealValue(sampleById.get(account.id) ?? account.dealValue, profile.acv),
    })),
  };
}

function floorsClear(accounts: TargetAccount[], config: AbmConfig): boolean {
  const metrics = calculateStageMetrics(accounts, config);
  const pipeline = metrics.find((stage) => stage.state === 'IN_PIPELINE');
  const suppressed = metrics.find((stage) => stage.state === 'SUPPRESSED');
  return pipeline?.deliveryStatus !== 'DELIVERY_BLOCKED' && suppressed?.deliveryStatus !== 'DELIVERY_BLOCKED';
}

/** Smallest list and committee that let in-pipeline run and exclusions apply. People counts stay a planning estimate. */
export function suggestFloorFix(
  accounts: TargetAccount[],
  config: AbmConfig
): { targetAccounts: number; committeeSize: number } {
  const startAccounts =
    config.tierCounts.TIER_1 + config.tierCounts.TIER_2 + config.tierCounts.TIER_3;
  for (let committee = config.avgCommitteeSize; committee <= LIMITS.committee[1]; committee += 1) {
    if (floorsClear(accounts, { ...config, avgCommitteeSize: committee })) {
      return { targetAccounts: startAccounts, committeeSize: committee };
    }
  }
  const committee = Math.min(LIMITS.committee[1], Math.max(12, config.avgCommitteeSize));
  for (let count = Math.max(LIMITS.accounts[0], startAccounts); count <= LIMITS.accounts[1]; count += 5) {
    const tierCounts = splitAccountTiers(count);
    if (floorsClear(accounts, { ...config, avgCommitteeSize: committee, tierCounts })) {
      return { targetAccounts: count, committeeSize: committee };
    }
  }
  return { targetAccounts: LIMITS.accounts[1], committeeSize: LIMITS.committee[1] };
}

export function windowCoveringCycle(conversionType: ConversionType, cycleDays: number): number {
  const allowed = allowedPostClickWindows(conversionType);
  return allowed.find((days) => days >= cycleDays) ?? allowed[allowed.length - 1];
}

export function challengeSetup(id: ChallengeId): { mode: ArchitectureMode; lag: number; window: number | null } {
  if (id === 'rescue') return { mode: 'MANUAL_AGENCY', lag: 95, window: 30 };
  return { mode: 'MANUAL_AGENCY', lag: 7, window: null };
}

function tally(title: string, checks: ScoreCheck[]): PlanScore {
  return {
    title,
    checks,
    max: checks.reduce((sum, check) => sum + check.max, 0),
    points: checks.reduce((sum, check) => sum + check.points, 0),
  };
}

export function scorePlan(facts: ScoreFacts): PlanScore {
  if (facts.challengeId === 'leaky') {
    const fresh = facts.uploadLagDays <= 7;
    const live = facts.mode === 'API_NATIVE';
    return tally('Fix this leaky funnel', [
      {
        id: 'fresh',
        label: 'The CRM file is no older than a week',
        passed: fresh,
        points: fresh ? 40 : 0,
        max: 40,
        hint: 'A file older than a week leaves closed accounts in the live audience. This lag is the plan setting, not a LinkedIn statistic.',
      },
      {
        id: 'live',
        label: 'Lists update from the CRM as deals close',
        passed: live,
        points: live ? 60 : 0,
        max: 60,
        hint: 'A weekly file keeps spending on closed and disqualified accounts until the next upload. Live sync stops that spend in this simulator.',
      },
    ]);
  }

  if (facts.challengeId === 'rescue') {
    const onTime = facts.uploadLagDays <= 90;
    const covered = facts.salesCycleDays <= facts.postClickWindowDays;
    return tally('Rescue the 95-day deal', [
      {
        id: 'ontime',
        label: 'The CRM upload is within 90 days',
        passed: onTime,
        points: onTime ? 50 : 0,
        max: 50,
        hint: 'LinkedIn rejects a conversion older than 90 days. That cutoff is a LinkedIn rule.',
      },
      {
        id: 'window',
        label: 'The credit window covers the sales cycle',
        passed: covered,
        points: covered ? 50 : 0,
        max: 50,
        hint: `The cycle is ${facts.salesCycleDays} days and the window is ${facts.postClickWindowDays}. A longer cycle is accepted and then left uncredited. The window lengths are a LinkedIn rule.`,
      },
    ]);
  }

  const pipeline = !facts.inPipelineBlocked;
  const exclusion = !facts.exclusionBlocked;
  const onTime = facts.uploadLagDays <= 90;
  const covered = facts.salesCycleDays <= facts.postClickWindowDays;
  const live = facts.mode === 'API_NATIVE';
  return tally('Plan score', [
    {
      id: 'pipeline',
      label: 'In-pipeline is large enough to run',
      passed: pipeline,
      points: pipeline ? 25 : 0,
      max: 25,
      hint: 'LinkedIn pauses a list under 300 matched people. The people count is a planning estimate. The 300 is a LinkedIn rule.',
    },
    {
      id: 'exclusion',
      label: 'Closed accounts can be excluded',
      passed: exclusion,
      points: exclusion ? 15 : 0,
      max: 15,
      hint: 'An exclusion list under 300 matched people is paused too, so closed accounts stay reachable.',
    },
    {
      id: 'ontime',
      label: 'The CRM upload is within 90 days',
      passed: onTime,
      points: onTime ? 20 : 0,
      max: 20,
      hint: 'LinkedIn rejects a conversion older than 90 days.',
    },
    {
      id: 'window',
      label: 'The credit window covers the sales cycle',
      passed: covered,
      points: covered ? 20 : 0,
      max: 20,
      hint: `Cycle ${facts.salesCycleDays} days, window ${facts.postClickWindowDays} days. Deals after the window are not credited.`,
    },
    {
      id: 'live',
      label: 'Lists update from the CRM as deals close',
      passed: live,
      points: live ? 20 : 0,
      max: 20,
      hint: 'Weekly files keep spending on accounts that already closed. The dollar waste is a planning estimate.',
    },
  ]);
}

export function agentMoves(input: {
  accounts: TargetAccount[];
  config: AbmConfig;
  capi: Pick<CapiSimulationInput, 'uploadLagDays' | 'daysSinceTouchpoint' | 'postClickAttributionWindowDays' | 'conversionType'>;
}): AgentMove[] {
  const moves: AgentMove[] = [];
  if (input.capi.uploadLagDays > 90) {
    moves.push({
      id: 'shorten_lag',
      title: 'Bring the CRM upload inside 90 days',
      detail:
        'LinkedIn rejects this upload. Set the lag to 1 day so a closed deal can be considered. The 90-day cutoff is a LinkedIn rule.',
      why: 'A deal that is real in the CRM still never enters LinkedIn reporting if the event is older than 90 days. The credit window cannot rescue a rejected upload.',
      applyLabel: 'Set upload lag to 1 day',
    });
  }
  if (input.capi.daysSinceTouchpoint > input.capi.postClickAttributionWindowDays) {
    const next = windowCoveringCycle(input.capi.conversionType, input.capi.daysSinceTouchpoint);
    const covers = next >= input.capi.daysSinceTouchpoint;
    moves.push({
      id: 'cover_cycle',
      title: covers ? `Lengthen the credit window to ${next} days` : `Use the longest window, ${next} days`,
      detail: covers
        ? `The sales cycle is ${input.capi.daysSinceTouchpoint} days. A ${input.capi.postClickAttributionWindowDays}-day window accepts the deal and does not credit it.`
        : `This milestone allows ${next} days at most. A ${input.capi.daysSinceTouchpoint}-day cycle still falls outside that window.`,
      why: 'B2B cycles often outlast both the 90-day click window Campaign Manager starts with and the 30-day click window an unset API rule starts with. LinkedIn can accept the file and still leave the revenue uncredited.',
      applyLabel: covers ? `Set the window to ${next} days` : `Set the window to ${next} days`,
    });
  }
  if (input.config.mode === 'MANUAL_AGENCY') {
    moves.push({
      id: 'live_sync',
      title: 'Update lists when the CRM changes',
      detail:
        'A weekly file leaves closed accounts in market until someone uploads. Live sync removes them in this simulator. The waste dollars are a planning estimate.',
      why: 'Suppression only saves money once LinkedIn is holding the new list. Until the file is replaced, you keep paying to reach people who already bought or were disqualified.',
      applyLabel: 'Switch to live CRM sync',
    });
  }
  const metrics = calculateStageMetrics(input.accounts, input.config);
  const pipeline = metrics.find((stage) => stage.state === 'IN_PIPELINE');
  const suppressed = metrics.find((stage) => stage.state === 'SUPPRESSED');
  if (pipeline?.deliveryStatus === 'DELIVERY_BLOCKED' || suppressed?.deliveryStatus === 'DELIVERY_BLOCKED') {
    const fix = suggestFloorFix(input.accounts, input.config);
    moves.push({
      id: 'clear_floor',
      title: 'Grow the list until LinkedIn will run it',
      detail: `In-pipeline needs 300 matched people before ads run, and the exclusion list needs 300 before closed accounts drop off. A list of ${fix.targetAccounts.toLocaleString()} accounts with a committee of ${fix.committeeSize} clears both in this estimate. The 300 is a LinkedIn rule. The people count is not.`,
      why: 'A paused list does not deliver and does not exclude. The budget you hoped to aim at open pipeline, or to pull off closed accounts, sits still.',
      applyLabel: `Use ${fix.targetAccounts.toLocaleString()} accounts`,
    });
  }
  return moves;
}

export function applyAgentMove(
  id: AgentMoveId,
  accounts: TargetAccount[],
  config: AbmConfig,
  capi: Pick<CapiSimulationInput, 'uploadLagDays' | 'daysSinceTouchpoint' | 'postClickAttributionWindowDays' | 'conversionType'>
): MoveApplication | null {
  if (id === 'shorten_lag') return { uploadLagDays: 1 };
  if (id === 'live_sync') return { mode: 'API_NATIVE', uploadLagDays: Math.min(1, capi.uploadLagDays) };
  if (id === 'cover_cycle') {
    return { postClickWindowDays: windowCoveringCycle(capi.conversionType, capi.daysSinceTouchpoint) };
  }
  if (id === 'clear_floor') {
    const fix = suggestFloorFix(accounts, config);
    return {
      committeeSize: fix.committeeSize,
      targetAccounts: fix.targetAccounts,
      tierCounts: splitAccountTiers(fix.targetAccounts),
    };
  }
  return null;
}

export function challengeLesson(
  id: ChallengeId | null,
  points: number,
  max: number
): { title: string; body: string; learned: boolean } | null {
  if (id === 'leaky') {
    return {
      learned: points >= max,
      title: points >= max ? 'Lesson learned' : 'What this challenge is teaching',
      body: 'A weekly file keeps paying to reach accounts that already closed or were disqualified. Live CRM sync takes them out when the stage changes. The dollars are a planning estimate. The delay is the manual process.',
    };
  }
  if (id === 'rescue') {
    return {
      learned: points >= max,
      title: points >= max ? 'Lesson learned' : 'What this challenge is teaching',
      body: 'LinkedIn rejects an upload older than 90 days. A credit window shorter than the sales cycle can still accept the file and leave the deal uncredited. Both have to be fixed. A longer window does not override the 90-day cutoff.',
    };
  }
  return null;
}

export function buildShare(input: {
  profile: ProspectProfile;
  mode: ArchitectureMode;
  threshold: number;
  lag: number;
  window: number;
  challenge: ChallengeId | null;
  knobs?: Partial<SpendKnobs>;
}): PlayShare {
  const profile = sanitizeProfile(input.profile);
  const knobs = sanitizeSpendKnobs(input.knobs);
  return {
    v: 1,
    company: profile.company,
    industryId: profile.industryId,
    acv: profile.acv,
    cycle: profile.salesCycleDays,
    budget: profile.monthlyBudget,
    accounts: profile.targetAccounts,
    committee: profile.committeeSize,
    mode: input.mode,
    threshold: clampInt(input.threshold, LIMITS.threshold[0], LIMITS.threshold[1]),
    lag: clampInt(input.lag, LIMITS.lag[0], LIMITS.lag[1]),
    window: input.window,
    challenge: input.challenge,
    cpm: knobs.cpm,
    ctrPct: knobs.ctrPct,
    leadFormPct: knobs.leadFormPct,
    nonIcpPct: knobs.nonIcpPct,
    leadToMqlPct: knobs.leadToMqlPct,
  };
}

export function profileFromShare(share: PlayShare): ProspectProfile {
  return sanitizeProfile({
    company: share.company,
    industryId: share.industryId,
    acv: share.acv,
    salesCycleDays: share.cycle,
    monthlyBudget: share.budget,
    targetAccounts: share.accounts,
    committeeSize: share.committee,
  });
}

export function sanitizeShare(value: unknown): PlayShare | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<PlayShare>;
  if (raw.v !== 1) return null;
  if (raw.mode !== 'API_NATIVE' && raw.mode !== 'MANUAL_AGENCY') return null;
  if (raw.challenge !== null && raw.challenge !== 'leaky' && raw.challenge !== 'rescue') return null;
  if (typeof raw.company !== 'string') return null;
  const profile = profileFromShare({
    v: 1,
    company: raw.company,
    industryId: typeof raw.industryId === 'string' ? raw.industryId : 'enterprise_saas',
    acv: Number(raw.acv),
    cycle: Number(raw.cycle),
    budget: Number(raw.budget),
    accounts: Number(raw.accounts),
    committee: Number(raw.committee),
    mode: raw.mode,
    threshold: 1,
    lag: 0,
    window: 30,
    challenge: raw.challenge,
    cpm: 63,
    ctrPct: 0.67,
    leadFormPct: 5.9,
    nonIcpPct: 20,
    leadToMqlPct: 40,
  });
  const knobs = sanitizeSpendKnobs({
    cpm: raw.cpm,
    ctrPct: raw.ctrPct,
    leadFormPct: raw.leadFormPct,
    nonIcpPct: raw.nonIcpPct,
    leadToMqlPct: raw.leadToMqlPct,
  });
  return {
    v: 1,
    company: profile.company,
    industryId: profile.industryId,
    acv: profile.acv,
    cycle: profile.salesCycleDays,
    budget: profile.monthlyBudget,
    accounts: profile.targetAccounts,
    committee: profile.committeeSize,
    mode: raw.mode,
    threshold: clampInt(Number(raw.threshold), LIMITS.threshold[0], LIMITS.threshold[1]),
    lag: clampInt(Number(raw.lag), LIMITS.lag[0], LIMITS.lag[1]),
    window: clampPostClickWindow('QUALIFIED_LEAD', Number(raw.window)),
    challenge: raw.challenge,
    ...knobs,
  };
}

export function encodeShare(share: PlayShare): string {
  const bytes = new TextEncoder().encode(JSON.stringify(share));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/g, '');
}

export function decodeShare(encoded: string): PlayShare | null {
  try {
    const padded = encoded.replaceAll('-', '+').replaceAll('_', '/');
    const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4));
    const binary = atob(padded + pad);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return sanitizeShare(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}

export function withPlayParam(search: string, encoded: string): string {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  params.set('play', encoded);
  return params.toString();
}

export function readPlayParam(search: string): PlayShare | null {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const encoded = params.get('play');
  if (!encoded) return null;
  return decodeShare(encoded);
}
