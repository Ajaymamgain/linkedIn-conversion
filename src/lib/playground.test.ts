import { describe, expect, it } from 'vitest';
import { INITIAL_ABM_CONFIG, INITIAL_TARGET_ACCOUNTS } from './mockData';
import { calculateStageMetrics } from './engine/abmEngine';
import { INDUSTRY_BENCHMARK_PRESETS } from './engine/roiEngine';
import {
  applyAgentMove,
  agentMoves,
  buildShare,
  decodeShare,
  defaultProspect,
  encodeShare,
  personalize,
  profileFromIndustry,
  readPlayParam,
  sanitizeProfile,
  sanitizeShare,
  scorePlan,
  splitAccountTiers,
  suggestFloorFix,
  windowCoveringCycle,
  withPlayParam,
} from './playground';
import { CAPI_PRESETS } from './mockData';

const enterprise = INDUSTRY_BENCHMARK_PRESETS[0];

describe('personalize', () => {
  it('keeps the Enterprise SaaS book when the prospect matches that preset', () => {
    const profile = profileFromIndustry('enterprise_saas', 'Northwind');
    const plan = personalize({
      accounts: INITIAL_TARGET_ACCOUNTS.map((account) => ({ ...account })),
      abmConfig: { ...enterprise.abmConfig, tierCounts: { ...enterprise.abmConfig.tierCounts } },
      roiInput: { ...enterprise.roiInput },
      capiInput: { ...CAPI_PRESETS[0].input },
      profile,
    });
    expect(plan.profile.company).toBe('Northwind');
    expect(plan.abmConfig.tierCounts).toEqual({ TIER_1: 24, TIER_2: 34, TIER_3: 22 });
    expect(plan.abmConfig.monthlyBudget).toBe(45_000);
    expect(plan.abmConfig.avgCommitteeSize).toBe(22);
    expect(plan.roiInput.salesCycleDays).toBe(145);
    expect(plan.capiInput.daysSinceTouchpoint).toBe(145);
    expect(plan.accounts.find((account) => account.dealValue === 210_000)?.dealValue).toBe(210_000);
  });

  it('scales named-account dollars with the prospect ACV and resizes the list', () => {
    const profile = sanitizeProfile({
      ...defaultProspect(),
      company: '  Café Robotics  ',
      acv: 55_000,
      targetAccounts: 40,
      committeeSize: 10,
      monthlyBudget: 20_000,
      salesCycleDays: 60,
    });
    const plan = personalize({
      accounts: INITIAL_TARGET_ACCOUNTS.map((account) => ({ ...account, state: 'ENGAGED' })),
      abmConfig: { ...INITIAL_ABM_CONFIG, tierCounts: { ...INITIAL_ABM_CONFIG.tierCounts } },
      roiInput: { ...enterprise.roiInput },
      capiInput: { ...CAPI_PRESETS[0].input },
      profile,
    });
    expect(plan.profile.company).toBe('Café Robotics');
    const tiers = splitAccountTiers(40);
    expect(tiers.TIER_1 + tiers.TIER_2 + tiers.TIER_3).toBe(40);
    expect(plan.abmConfig.tierCounts).toEqual(tiers);
    expect(plan.accounts.every((account) => account.state === 'ENGAGED')).toBe(true);
    const sample = INITIAL_TARGET_ACCOUNTS.find((account) => account.dealValue === 210_000)!;
    const scaled = plan.accounts.find((account) => account.id === sample.id)!;
    expect(scaled.dealValue).toBe(105_000);
    expect(plan.capiInput.conversionValue).toBe(55_000);
    expect(plan.roiInput.salesCycleDays).toBe(60);
  });

  it('clamps out-of-range prospect numbers and stays idempotent', () => {
    const once = sanitizeProfile({
      company: '',
      industryId: 'nope',
      acv: 9,
      salesCycleDays: 900,
      monthlyBudget: 1,
      targetAccounts: 2,
      committeeSize: 99,
    });
    const twice = sanitizeProfile(once);
    expect(once).toEqual(twice);
    expect(once.company).toBe('Your company');
    expect(once.industryId).toBe('enterprise_saas');
    expect(once.acv).toBe(5_000);
    expect(once.salesCycleDays).toBe(365);
    expect(once.targetAccounts).toBe(12);
    expect(once.committeeSize).toBe(40);
  });
});

describe('score and floor', () => {
  it('suggests a larger list that clears the 300-person pause', () => {
    const config = { ...enterprise.abmConfig, tierCounts: { ...enterprise.abmConfig.tierCounts } };
    const accounts = INITIAL_TARGET_ACCOUNTS.map((account) => ({ ...account }));
    const before = calculateStageMetrics(accounts, config);
    expect(before.find((stage) => stage.state === 'IN_PIPELINE')?.deliveryStatus).toBe('DELIVERY_BLOCKED');
    const fix = suggestFloorFix(accounts, config);
    const after = calculateStageMetrics(accounts, {
      ...config,
      avgCommitteeSize: fix.committeeSize,
      tierCounts: splitAccountTiers(fix.targetAccounts),
    });
    expect(after.find((stage) => stage.state === 'IN_PIPELINE')?.deliveryStatus).not.toBe('DELIVERY_BLOCKED');
    expect(after.find((stage) => stage.state === 'SUPPRESSED')?.deliveryStatus).toBe('EXCLUDED');
  });

  it('scores a leaky weekly file below a live sync', () => {
    const facts = {
      mode: 'MANUAL_AGENCY' as const,
      uploadLagDays: 7,
      salesCycleDays: 145,
      postClickWindowDays: 90,
      inPipelineBlocked: true,
      exclusionBlocked: true,
      challengeId: 'leaky' as const,
    };
    const leaky = scorePlan(facts);
    const fixed = scorePlan({ ...facts, mode: 'API_NATIVE' });
    expect(leaky.points).toBe(40);
    expect(fixed.points).toBe(100);
    expect(fixed.title).toBe('Fix this leaky funnel');
  });

  it('rescues a 95-day upload only when the lag and the window both clear', () => {
    const base = {
      mode: 'MANUAL_AGENCY' as const,
      salesCycleDays: 145,
      inPipelineBlocked: false,
      exclusionBlocked: false,
      challengeId: 'rescue' as const,
    };
    expect(scorePlan({ ...base, uploadLagDays: 95, postClickWindowDays: 365 }).points).toBe(50);
    expect(scorePlan({ ...base, uploadLagDays: 1, postClickWindowDays: 30 }).points).toBe(50);
    const rescued = scorePlan({ ...base, uploadLagDays: 1, postClickWindowDays: 180 });
    expect(rescued.points).toBe(100);
    expect(rescued.checks.every((check) => check.passed)).toBe(true);
  });

  it('picks a LinkedIn window that can cover the cycle', () => {
    expect(windowCoveringCycle('QUALIFIED_LEAD', 145)).toBe(180);
    expect(windowCoveringCycle('QUALIFIED_LEAD', 90)).toBe(90);
    expect(windowCoveringCycle('KEY_PAGE_VIEW', 145)).toBe(90);
  });

  it('offers the late-upload move before the live-sync move', () => {
    const moves = agentMoves({
      accounts: INITIAL_TARGET_ACCOUNTS,
      config: { ...enterprise.abmConfig, mode: 'MANUAL_AGENCY', tierCounts: { ...enterprise.abmConfig.tierCounts } },
      capi: {
        uploadLagDays: 95,
        daysSinceTouchpoint: 145,
        postClickAttributionWindowDays: 30,
        conversionType: 'QUALIFIED_LEAD',
      },
    });
    expect(moves.map((move) => move.id)).toEqual(['shorten_lag', 'cover_cycle', 'live_sync', 'clear_floor']);
    const applied = applyAgentMove('cover_cycle', INITIAL_TARGET_ACCOUNTS, enterprise.abmConfig, {
      uploadLagDays: 95,
      daysSinceTouchpoint: 145,
      postClickAttributionWindowDays: 30,
      conversionType: 'QUALIFIED_LEAD',
    });
    expect(applied?.postClickWindowDays).toBe(180);
  });
});

describe('share state', () => {
  it('round-trips a prospect, including a non-ascii company name', () => {
    const share = buildShare({
      profile: profileFromIndustry('mid_market_b2b', 'Café Robotics'),
      mode: 'MANUAL_AGENCY',
      threshold: 6,
      lag: 95,
      window: 180,
      challenge: 'rescue',
    });
    const decoded = decodeShare(encodeShare(share));
    expect(decoded).toEqual(share);
    expect(decoded?.company).toBe('Café Robotics');
  });

  it('rejects garbage and clamps a hostile payload', () => {
    expect(decodeShare('not-json')).toBeNull();
    expect(decodeShare(encodeShare({ ...buildShare({
      profile: defaultProspect(),
      mode: 'API_NATIVE',
      threshold: 4,
      lag: 1,
      window: 90,
      challenge: null,
    }), v: 2 as never }))).toBeNull();
    const hostile = sanitizeProfile({
      company: 'X',
      industryId: 'enterprise_saas',
      acv: 9_999_999,
      salesCycleDays: 1,
      monthlyBudget: 1,
      targetAccounts: 9_999,
      committeeSize: 1,
    });
    const encoded = encodeShare(buildShare({
      profile: hostile,
      mode: 'API_NATIVE',
      threshold: 50,
      lag: 400,
      window: 999,
      challenge: null,
    }));
    const decoded = decodeShare(encoded);
    expect(decoded?.acv).toBe(500_000);
    expect(decoded?.accounts).toBe(500);
    expect(decoded?.lag).toBe(120);
    expect(decoded?.window).toBe(365);
    expect(decoded?.threshold).toBe(10);
  });

  it('keeps dev=1 when the play param is added or read', () => {
    const share = buildShare({
      profile: defaultProspect(),
      mode: 'API_NATIVE',
      threshold: 4,
      lag: 1,
      window: 90,
      challenge: 'leaky',
    });
    const search = withPlayParam('dev=1', encodeShare(share));
    expect(search.startsWith('dev=1')).toBe(true);
    expect(readPlayParam(`?${search}`)?.challenge).toBe('leaky');
    expect(readPlayParam('?dev=1')).toBeNull();
  });

  it('fills spend knobs when an older link omits them', () => {
    const decoded = sanitizeShare({
      v: 1,
      company: 'Northwind',
      industryId: 'enterprise_saas',
      acv: 110000,
      cycle: 145,
      budget: 45000,
      accounts: 80,
      committee: 22,
      mode: 'API_NATIVE',
      threshold: 4,
      lag: 1,
      window: 90,
      challenge: null,
    });
    expect(decoded?.cpm).toBe(63);
    expect(decoded?.ctrPct).toBe(0.67);
    expect(decoded?.leadFormPct).toBe(5.9);
  });
});
