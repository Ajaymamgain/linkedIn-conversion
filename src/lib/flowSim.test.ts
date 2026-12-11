import { describe, expect, it } from 'vitest';
import { calculateStageMetrics } from './engine/abmEngine';
import { INITIAL_TARGET_ACCOUNTS } from './mockData';
import { INDUSTRY_BENCHMARK_PRESETS } from './engine/roiEngine';
import {
  creditLane,
  dealSum,
  laneAtWeek,
  routeAccount,
  snapshotAtWeek,
} from './flowSim';
import type { AbmConfig, StageMetrics, TargetAccount } from './types';

const config: AbmConfig = {
  mode: 'API_NATIVE',
  engagementThreshold: 4,
  monthlyBudget: 45000,
  avgCommitteeSize: 22,
  tierCounts: { TIER_1: 24, TIER_2: 34, TIER_3: 22 },
};

function stage(
  state: StageMetrics['state'],
  status: StageMetrics['deliveryStatus'],
  matched: number
): StageMetrics {
  return {
    state,
    label: state,
    subtitle: '',
    accountCount: 10,
    totalMembers: matched,
    estimatedMatchedMembers: matched,
    deliveryStatus: status,
    deficitToFloor: Math.max(0, 300 - matched),
  };
}

const openLists: StageMetrics[] = [
  stage('COLD', 'ACTIVE', 631),
  stage('ENGAGED', 'ACTIVE', 354),
  stage('IN_PIPELINE', 'DELIVERY_BLOCKED', 92),
  stage('SUPPRESSED', 'DELIVERY_BLOCKED', 154),
];

function account(partial: Partial<TargetAccount> & Pick<TargetAccount, 'state'>): TargetAccount {
  return {
    id: 'a',
    name: 'Northstar',
    domain: 'northstar.example',
    industry: 'Logistics',
    tier: 'TIER_1',
    buyingCommitteeSize: 12,
    engagements30d: 6,
    dealValue: 120000,
    crmStage: 'PROPOSAL',
    lastActivityTimestamp: 0,
    ...partial,
  };
}

const capi = { uploadLagDays: 1, daysSinceTouchpoint: 30, postClickAttributionWindowDays: 90 };

describe('playable funnel routing', () => {
  it('parks in-pipeline accounts on the pause branch when that list is under 300', () => {
    const route = routeAccount(account({ state: 'IN_PIPELINE' }), openLists, config, capi);
    expect(route.path.at(-1)).toBe('paused');
    expect(route.reason).toContain('300');
    expect(route.advice).toContain('208');
  });

  it('keeps an engaged account in a list that can run', () => {
    const route = routeAccount(account({ state: 'ENGAGED' }), openLists, config, capi);
    expect(route.path).toEqual(['target', 'aware', 'matched']);
  });

  it('will not exclude closed accounts while the exclusion list is under 300', () => {
    const route = routeAccount(
      account({ state: 'SUPPRESSED', crmStage: 'DISQUALIFIED' }),
      openLists,
      config,
      capi
    );
    expect(route.path.at(-1)).toBe('paused');
    expect(route.reason).toContain('exclusion');
    expect(route.advice).toContain('146');
  });

  it('excludes accounts once the exclusion list clears 300 people', () => {
    const lists = openLists.map((item) =>
      item.state === 'SUPPRESSED' ? stage('SUPPRESSED', 'EXCLUDED', 420) : item
    );
    const route = routeAccount(
      account({ state: 'SUPPRESSED', crmStage: 'DISQUALIFIED' }),
      lists,
      config,
      capi
    );
    expect(route.path.at(-1)).toBe('excluded');
  });

  it('rejects a closed deal uploaded after 90 days before it checks the credit window', () => {
    expect(creditLane({ uploadLagDays: 91, daysSinceTouchpoint: 10, postClickAttributionWindowDays: 365 })).toBe(
      'upload_late'
    );
    const route = routeAccount(
      account({ state: 'SUPPRESSED', crmStage: 'CLOSED_WON' }),
      openLists,
      config,
      { uploadLagDays: 95, daysSinceTouchpoint: 10, postClickAttributionWindowDays: 365 }
    );
    expect(route.path.at(-1)).toBe('upload_late');
    expect(route.reason).toContain('90');
  });

  it('keeps a closed deal that falls outside the credit window', () => {
    const route = routeAccount(
      account({ state: 'SUPPRESSED', crmStage: 'CLOSED_WON' }),
      openLists,
      config,
      { uploadLagDays: 1, daysSinceTouchpoint: 145, postClickAttributionWindowDays: 90 }
    );
    expect(route.path.at(-1)).toBe('outside_window');
  });

  it('credits a closed deal inside the window and inside 90 days', () => {
    const route = routeAccount(
      account({ state: 'SUPPRESSED', crmStage: 'CLOSED_WON' }),
      openLists,
      config,
      capi
    );
    expect(route.path.at(-1)).toBe('credited');
  });

  it('holds a weekly-list account on its current stage until the file is uploaded', () => {
    const route = routeAccount(
      account({ state: 'ENGAGED', pendingManualState: 'IN_PIPELINE' }),
      openLists,
      { ...config, mode: 'MANUAL_AGENCY' },
      capi
    );
    expect(route.waiting).toBe(true);
    expect(route.path.at(-1)).toBe('matched');
    expect(route.reason).toContain('weekly');
  });

  it('steps tokens from target toward their final lane and sums the deals sitting there', () => {
    const routes = [
      routeAccount(account({ id: '1', state: 'ENGAGED', dealValue: 1000 }), openLists, config, capi),
      routeAccount(
        account({ id: '2', state: 'SUPPRESSED', crmStage: 'CLOSED_WON', dealValue: 5000 }),
        openLists,
        config,
        capi
      ),
    ];
    expect(laneAtWeek(routes[1].path, 0)).toBe('target');
    expect(laneAtWeek(routes[1].path, 99)).toBe('credited');
    const early = snapshotAtWeek(routes, 0);
    const late = snapshotAtWeek(routes, 5);
    expect(dealSum(early, ['credited'])).toBe(0);
    expect(dealSum(late, ['credited'])).toBe(5000);
    expect(dealSum(late, ['matched'])).toBe(1000);
  });

  it('matches the opening Enterprise SaaS plan: in-pipeline and exclusion both pause', () => {
    const industry = INDUSTRY_BENCHMARK_PRESETS[0];
    const metrics = calculateStageMetrics(INITIAL_TARGET_ACCOUNTS, industry.abmConfig);
    const pipeline = INITIAL_TARGET_ACCOUNTS.find((item) => item.state === 'IN_PIPELINE');
    const closed = INITIAL_TARGET_ACCOUNTS.find((item) => item.crmStage === 'CLOSED_WON');
    expect(pipeline).toBeTruthy();
    expect(closed).toBeTruthy();
    const paused = routeAccount(pipeline!, metrics, industry.abmConfig, {
      uploadLagDays: 1,
      daysSinceTouchpoint: 145,
      postClickAttributionWindowDays: 90,
    });
    const won = routeAccount(closed!, metrics, industry.abmConfig, {
      uploadLagDays: 1,
      daysSinceTouchpoint: 145,
      postClickAttributionWindowDays: 90,
    });
    expect(paused.path.at(-1)).toBe('paused');
    expect(won.path.at(-1)).toBe('outside_window');
  });
});
