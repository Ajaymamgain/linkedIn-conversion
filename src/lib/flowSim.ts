import type { AbmConfig, CapiSimulationInput, StageMetrics, TargetAccount } from './types';
import { LINKEDIN_CONSTANTS } from './engine/constants';

export type FlowLane =
  | 'target'
  | 'aware'
  | 'matched'
  | 'lead'
  | 'opportunity'
  | 'credited'
  | 'paused'
  | 'excluded'
  | 'outside_window'
  | 'upload_late';

export const FLOW_WEEKS = 6;

export interface FlowRoute {
  accountId: string;
  name: string;
  dealValue: number;
  path: FlowLane[];
  waiting: boolean;
  reason: string;
  advice: string;
}

export interface FlowSnapshot {
  week: number;
  lane: FlowLane;
  route: FlowRoute;
}

const SPINE: FlowLane[] = ['target', 'aware', 'matched', 'lead', 'opportunity'];

export function laneAtWeek(path: FlowLane[], week: number): FlowLane {
  if (path.length === 0) return 'target';
  const index = Math.max(0, Math.min(path.length - 1, Math.floor(week)));
  return path[index];
}

export function creditLane(input: Pick<CapiSimulationInput, 'uploadLagDays' | 'daysSinceTouchpoint' | 'postClickAttributionWindowDays'>): FlowLane {
  if (input.uploadLagDays > LINKEDIN_CONSTANTS.CAPI_MAX_UPLOAD_CUTOFF_DAYS) return 'upload_late';
  if (input.daysSinceTouchpoint > input.postClickAttributionWindowDays) return 'outside_window';
  return 'credited';
}

function blocked(metrics: StageMetrics[], state: StageMetrics['state']): boolean {
  return metrics.find((stage) => stage.state === state)?.deliveryStatus === 'DELIVERY_BLOCKED';
}

function deficit(metrics: StageMetrics[], state: StageMetrics['state']): number {
  return metrics.find((stage) => stage.state === state)?.deficitToFloor ?? 0;
}

export function routeAccount(
  account: TargetAccount,
  metrics: StageMetrics[],
  config: AbmConfig,
  capi: Pick<CapiSimulationInput, 'uploadLagDays' | 'daysSinceTouchpoint' | 'postClickAttributionWindowDays'>
): FlowRoute {
  const waiting = Boolean(
    config.mode === 'MANUAL_AGENCY' &&
      account.pendingManualState &&
      account.pendingManualState !== account.state
  );
  const path: FlowLane[] = ['target'];
  let reason = '';
  let advice = '';

  const waitNote = waiting
    ? ` The CRM already moved ${account.name}, but LinkedIn still has the old list until the weekly file is uploaded.`
    : '';

  if (account.state === 'COLD') {
    if (account.engagements30d > 0) path.push('aware');
    if (blocked(metrics, 'COLD')) {
      path.push('paused');
      reason = `The cold list is under 300 matched people, so LinkedIn will not run it.${waitNote}`;
      advice = `Add ${deficit(metrics, 'COLD').toLocaleString()} people, or combine this list with another. The people count is a planning estimate. The 300 minimum is a LinkedIn rule.`;
    } else {
      reason = `${account.name} is still a target account.${account.engagements30d > 0 ? ` ${account.engagements30d} recent visits are short of the threshold of ${config.engagementThreshold}.` : ''}${waitNote}`;
      advice = 'A site visit moves the account toward aware. The cold list can run because the planning estimate clears 300 people.';
    }
  } else if (account.state === 'ENGAGED') {
    path.push('aware');
    if (blocked(metrics, 'ENGAGED')) {
      path.push('paused');
      reason = `This account is aware, but the engaged list is under 300 matched people, so delivery is paused.${waitNote}`;
      advice = `Add ${deficit(metrics, 'ENGAGED').toLocaleString()} people before LinkedIn will serve this list.`;
    } else {
      path.push('matched');
      reason = `${account.name} crossed the engagement threshold and sits in a list LinkedIn can run.${waitNote}`;
      advice = 'A Lead Gen Form moves the account into pipeline. That form is filled in on LinkedIn.';
    }
  } else if (account.state === 'IN_PIPELINE') {
    path.push('aware', 'matched', 'lead', 'opportunity');
    if (blocked(metrics, 'IN_PIPELINE')) {
      path.push('paused');
      reason = `This opportunity is real, but the in-pipeline list has fewer than 300 matched people, so LinkedIn pauses delivery.${waitNote}`;
      advice = `Add ${deficit(metrics, 'IN_PIPELINE').toLocaleString()} people. Until then, ads to open opportunities do not run. The 300 minimum is a LinkedIn rule. The headcount is a planning estimate.`;
    } else {
      reason = `${account.name} is an open opportunity in a list LinkedIn can run.${waitNote}`;
      advice = 'When the deal closes, upload it within 90 days and inside the credit window or the ads will not be credited.';
    }
  } else if (account.crmStage === 'CLOSED_WON') {
    path.push('aware', 'matched', 'lead', 'opportunity', creditLane(capi));
    const lane = path[path.length - 1];
    if (lane === 'upload_late') {
      reason = `The deal closed, and the CRM upload is ${capi.uploadLagDays} days later. LinkedIn rejects an upload older than 90 days, so this revenue is not credited.${waitNote}`;
      advice = 'Upload the deal within 90 days of when it happened. A quarterly file that slips past day 90 is rejected even when the click is still inside the credit window.';
    } else if (lane === 'outside_window') {
      reason = `The deal is on day ${capi.daysSinceTouchpoint}. The credit window is ${capi.postClickAttributionWindowDays} days, so LinkedIn keeps the upload and does not credit the ads.${waitNote}`;
      advice = 'Lengthen the credit window if this milestone allows it, or send an earlier milestone such as a qualified lead. Campaign Manager starts at 90 days after a click. This planner starts at the API default of 30.';
    } else {
      reason = `${account.name} closed inside the credit window and inside the 90-day upload limit, so LinkedIn can credit it.${waitNote}`;
      advice = 'Save the click ID in the CRM. The click cookie itself lasts 30 days.';
    }
  } else if (blocked(metrics, 'SUPPRESSED')) {
    path.push('paused');
    reason = `This account should be excluded, but the exclusion list is under 300 matched people, so LinkedIn will not suppress it.${waitNote}`;
    advice = `Add ${deficit(metrics, 'SUPPRESSED').toLocaleString()} more contacts. Exclusion lists need 300 people too. That is a LinkedIn rule.`;
  } else {
    path.push('aware', 'excluded');
    reason = `${account.name} is on an exclusion list large enough for LinkedIn to stop delivery.${waitNote}`;
    advice = 'A live CRM sync moves closed and disqualified accounts here without waiting for a weekly file.';
  }

  if (waiting && !advice.includes('weekly')) {
    advice = `Upload the weekly list, or switch to a live CRM sync, so LinkedIn catches up. ${advice}`;
  }

  return {
    accountId: account.id,
    name: account.name,
    dealValue: account.dealValue,
    path,
    waiting,
    reason,
    advice,
  };
}

export function snapshotAtWeek(routes: FlowRoute[], week: number): FlowSnapshot[] {
  return routes.map((route) => ({
    week: Math.max(0, Math.min(FLOW_WEEKS - 1, Math.floor(week))),
    lane: laneAtWeek(route.path, week),
    route,
  }));
}

export function dealSum(snapshots: FlowSnapshot[], lanes: FlowLane[]): number {
  return snapshots
    .filter((shot) => lanes.includes(shot.lane))
    .reduce((sum, shot) => sum + shot.route.dealValue, 0);
}

export const LANE_COPY: Record<FlowLane, { title: string; hint: string }> = {
  target: {
    title: 'Target accounts',
    hint: 'Companies you chose to reach. A planning estimate of people comes from the buying committee.',
  },
  aware: {
    title: 'Aware',
    hint: 'Someone at the account has seen or visited. They move on when engagements cross your threshold.',
  },
  matched: {
    title: 'Matched audience',
    hint: 'LinkedIn can serve this list. The 300-person minimum is a LinkedIn rule. The people count is a planning estimate.',
  },
  lead: {
    title: 'Lead or MQL',
    hint: 'A Lead Gen Form, or enough engagement, put the account with sales.',
  },
  opportunity: {
    title: 'Opportunity',
    hint: 'An open deal. If this list is under 300 people, delivery pauses even though the deal is real.',
  },
  credited: {
    title: 'Closed, credited',
    hint: 'The deal landed inside the credit window and the CRM upload was within 90 days. LinkedIn can credit the ads.',
  },
  paused: {
    title: 'Delivery paused',
    hint: 'LinkedIn will not run or exclude a list under 300 matched people. Add people, or combine lists.',
  },
  excluded: {
    title: 'Excluded',
    hint: 'The exclusion list is large enough. These accounts come out of market.',
  },
  outside_window: {
    title: 'Not credited',
    hint: 'LinkedIn keeps the upload and does not credit the ads, because the deal is outside the credit window you set.',
  },
  upload_late: {
    title: 'Upload rejected',
    hint: 'A conversion older than 90 days is rejected. Day 90 still counts. The credit window does not override this.',
  },
};

export const SPINE_LANES = SPINE;
export const BRANCH_LANES: FlowLane[] = ['paused', 'excluded', 'outside_window', 'upload_late'];
