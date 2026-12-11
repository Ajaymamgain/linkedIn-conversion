import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SPEND_KNOBS,
  buildSpendChain,
  mistakeRows,
  pausedMemberShare,
  sanitizeSpendKnobs,
  strategyLessons,
  type SpendChainInput,
} from './spendChain';

function chain(patch: Partial<SpendChainInput> = {}) {
  const input: SpendChainInput = {
    monthlyBudget: 10_000,
    cpm: 50,
    ctr: 0.01,
    leadFormRate: 0.1,
    nonIcpShare: 0.2,
    pausedMemberShare: 0.25,
    leadToMqlRate: 0.5,
    mqlToSqlRate: 0.4,
    sqlToWonRate: 0.25,
    acv: 100_000,
    salesCycleDays: 100,
    uploadLagDays: 1,
    postClickWindowDays: 90,
    manualMonthlyWaste: 500,
    liveSync: true,
    ...patch,
  };
  return buildSpendChain(input);
}

describe('spend to pipeline', () => {
  it('walks budget through leaks, rates, and an uncredited long cycle', () => {
    const result = chain();
    expect(result.nonIcpWaste).toBe(2_000);
    expect(result.pausedWaste).toBe(2_000);
    expect(result.mediaBudget).toBe(6_000);
    expect(result.impressions).toBe(120_000);
    expect(result.engagedMembers).toBe(1_200);
    expect(result.leads).toBe(120);
    expect(result.impliedCpl).toBe(50);
    expect(result.mqls).toBe(60);
    expect(result.sqls).toBe(24);
    expect(result.opportunities).toBe(24);
    expect(result.pipelineDollars).toBe(2_400_000);
    expect(result.closedWonDollars).toBe(600_000);
    expect(result.outsideWindow).toBe(true);
    expect(result.uploadRejected).toBe(false);
    expect(result.creditedRevenue).toBe(0);
    expect(result.suppressionWaste).toBe(0);
  });

  it('rejects an upload older than 90 days even when the window is long', () => {
    const rejected = chain({ uploadLagDays: 91, postClickWindowDays: 365, salesCycleDays: 100 });
    const onTime = chain({ uploadLagDays: 90, postClickWindowDays: 365, salesCycleDays: 100 });
    expect(rejected.uploadRejected).toBe(true);
    expect(rejected.creditedRevenue).toBe(0);
    expect(onTime.uploadRejected).toBe(false);
    expect(onTime.creditedRevenue).toBe(onTime.closedWonDollars);
  });

  it('credits a deal when the cycle fits the window and the upload is on time', () => {
    const result = chain({ uploadLagDays: 1, postClickWindowDays: 180, salesCycleDays: 100 });
    expect(result.outsideWindow).toBe(false);
    expect(result.creditedRevenue).toBe(600_000);
  });

  it('keeps weekly waste only while lists are still a file', () => {
    const manual = chain({ liveSync: false, manualMonthlyWaste: 800, postClickWindowDays: 180 });
    const live = chain({ liveSync: true, manualMonthlyWaste: 800, postClickWindowDays: 180 });
    expect(manual.suppressionWaste).toBe(800);
    expect(live.suppressionWaste).toBe(0);
    expect(manual.creditedRevenue).toBe(600_000);
  });

  it('stops the media math when every list is paused', () => {
    const result = chain({ pausedMemberShare: 1, nonIcpShare: 0 });
    expect(result.mediaBudget).toBe(0);
    expect(result.impressions).toBe(0);
    expect(result.leads).toBe(0);
    expect(result.pipelineDollars).toBe(0);
  });

  it('measures the paused share from blocked matched people', () => {
    const share = pausedMemberShare([
      { estimatedMatchedMembers: 300, deliveryStatus: 'ACTIVE' },
      { estimatedMatchedMembers: 100, deliveryStatus: 'DELIVERY_BLOCKED' },
    ]);
    expect(share).toBeCloseTo(0.25);
    expect(pausedMemberShare([])).toBe(0);
  });

  it('names the lesson that matches the leak', () => {
    const late = strategyLessons(chain({ uploadLagDays: 95 }));
    expect(late.some((lesson) => lesson.id === 'lag')).toBe(true);
    const window = strategyLessons(chain({ uploadLagDays: 1, postClickWindowDays: 30, salesCycleDays: 145 }));
    expect(window.some((lesson) => lesson.id === 'window')).toBe(true);
    const file = strategyLessons(chain({ liveSync: false, postClickWindowDays: 365 }));
    expect(file.some((lesson) => lesson.id === 'suppress')).toBe(true);
  });

  it('marks a mistake only while it is still true', () => {
    const rows = mistakeRows(chain({ liveSync: false, uploadLagDays: 10, postClickWindowDays: 180 }), 0.25);
    const byId = Object.fromEntries(rows.map((row) => [row.id, row.happening]));
    expect(byId.icp).toBe(true);
    expect(byId.floor).toBe(true);
    expect(byId.file).toBe(true);
    expect(byId.lag).toBe(false);
    expect(byId.window).toBe(false);
  });

  it('clamps benchmark knobs and fills defaults', () => {
    expect(sanitizeSpendKnobs(null)).toEqual(DEFAULT_SPEND_KNOBS);
    expect(sanitizeSpendKnobs({ cpm: 1, ctrPct: 9, leadFormPct: 0, nonIcpPct: 99, leadToMqlPct: 1 })).toEqual({
      cpm: 20,
      ctrPct: 2,
      leadFormPct: 1,
      nonIcpPct: 60,
      leadToMqlPct: 5,
    });
  });
});
