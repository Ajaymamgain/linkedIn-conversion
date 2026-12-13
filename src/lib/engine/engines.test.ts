import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CAPI_PRESETS, INITIAL_TARGET_ACCOUNTS } from '../mockData';
import { calculateStageMetrics } from './abmEngine';
import { buildCapiPayload, evaluateCapiSimulation } from './capiEngine';
import {
  IDENTIFIER_EXAMPLES,
  LINKEDIN_CONSTANTS,
  allowedPostClickWindows,
  clampPostClickWindow,
  allowedViewThroughWindows,
  clampViewThroughWindow,
  viewThroughWindowDays,
} from './constants';
import { calculateRoiAndDemandFlow, INITIAL_ROI_INPUT } from './roiEngine';
import { planAccessCall } from './apiAccess';
import { evaluateDevTierWriteGuard } from './traceLogger';
import type { CapiSimulationInput } from '../types';

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

const baseInput: CapiSimulationInput = {
  ...CAPI_PRESETS[0].input,
};

describe('identifier normalization', () => {
  it('hashes trimmed lowercase emails and the official phone example', () => {
    expect(sha256(IDENTIFIER_EXAMPLES.workEmail.normalized)).toBe(IDENTIFIER_EXAMPLES.workEmail.sha256);
    expect(sha256(IDENTIFIER_EXAMPLES.personalEmail.normalized)).toBe(
      IDENTIFIER_EXAMPLES.personalEmail.sha256
    );
    expect(IDENTIFIER_EXAMPLES.workEmail.normalized).toBe(
      IDENTIFIER_EXAMPLES.workEmail.raw.trim().toLowerCase()
    );
    expect(sha256('16505551212')).toBe(IDENTIFIER_EXAMPLES.phone.sha256);
    expect(IDENTIFIER_EXAMPLES.phone.normalized).toBe('16505551212');
  });
});

describe('conversion rules and ingestion', () => {
  it('allows 180 and 365 only on the documented qualified types', () => {
    expect(allowedPostClickWindows('KEY_PAGE_VIEW')).toEqual([1, 7, 30, 90]);
    expect(allowedPostClickWindows('APPLY_JOB')).toEqual([1, 7, 30, 90]);
    expect(allowedPostClickWindows('DOWNLOAD')).not.toContain(180);
    expect(allowedPostClickWindows('PURCHASE')).toEqual([1, 7, 30, 90, 180, 365]);
    expect(allowedPostClickWindows('SALES_QUALIFIED_LEAD')).toContain(365);
    expect(clampPostClickWindow('KEY_PAGE_VIEW', 365)).toBe(90);
    expect(clampPostClickWindow('APPLY_JOB', 180)).toBe(90);
    expect(clampPostClickWindow('PURCHASE', 365)).toBe(365);
  });

  it('uses the API view-through default of 7, and 180 or 365 only for extended types', () => {
    expect(LINKEDIN_CONSTANTS.DEFAULT_VIEW_THROUGH_WINDOW_DAYS).toBe(7);
    expect(LINKEDIN_CONSTANTS.CAMPAIGN_MANAGER_VIEW_THROUGH_WINDOW_DAYS).toBe(90);
    expect(LINKEDIN_CONSTANTS.CAMPAIGN_MANAGER_POST_CLICK_WINDOW_DAYS).toBe(90);
    expect(viewThroughWindowDays()).toBe(7);
    expect(clampViewThroughWindow(1)).toBe(1);
    expect(clampViewThroughWindow(7)).toBe(7);
    expect(clampViewThroughWindow(30)).toBe(30);
    expect(clampViewThroughWindow(90)).toBe(90);
    expect(clampViewThroughWindow(14)).toBe(7);
    expect(clampViewThroughWindow(180)).toBe(90);
    expect(clampViewThroughWindow(365)).toBe(90);
    expect(allowedViewThroughWindows('PURCHASE')).toEqual([1, 7, 30, 90, 180, 365]);
    expect(allowedViewThroughWindows('KEY_PAGE_VIEW')).toEqual([1, 7, 30, 90]);
    expect(clampViewThroughWindow(365, 'PURCHASE')).toBe(365);
    expect(clampViewThroughWindow(365, 'KEY_PAGE_VIEW')).toBe(90);
    for (const days of [1, 7, 30, 90, 180, 365]) {
      const result = evaluateCapiSimulation({
        ...baseInput,
        conversionType: 'PURCHASE',
        postClickAttributionWindowDays: days,
      });
      expect(result.conversionRule.viewThroughAttributionWindowSize).toBe(7);
    }
  });

  it('rejects only an upload older than 90 days', () => {
    const onTime = evaluateCapiSimulation({ ...baseInput, uploadLagDays: 90, daysSinceTouchpoint: 10 });
    const late = evaluateCapiSimulation({ ...baseInput, uploadLagDays: 91, daysSinceTouchpoint: 10 });
    expect(onTime.ingestionStatus).toBe('ACCEPTED');
    expect(onTime.httpStatus).toBe(201);
    expect(late.status).toBe('REJECTED_90D_UPLOAD_LIMIT');
    expect(late.httpStatus).toBe(400);
    expect(late.ingestionStatus).toBe('REJECTED_90D_UPLOAD_LIMIT');
  });

  it('treats the post-click window as a rule setting, not an upload error', () => {
    const missed = evaluateCapiSimulation({
      ...baseInput,
      conversionType: 'PURCHASE',
      daysSinceTouchpoint: 210,
      uploadLagDays: 1,
      postClickAttributionWindowDays: 30,
    });
    const credited = evaluateCapiSimulation({
      ...baseInput,
      conversionType: 'PURCHASE',
      daysSinceTouchpoint: 210,
      uploadLagDays: 1,
      postClickAttributionWindowDays: 365,
      hasLiFatId: true,
      crmCachedLiFatId: true,
      hasLeadUrn: true,
      hasWorkEmail: true,
      hasPersonalEmail: true,
    });
    expect(missed.status).toBe('ACCEPTED_OUTSIDE_WINDOW');
    expect(missed.httpStatus).toBe(201);
    expect(missed.conversionRule.postClickAttributionWindowSize).toBe(30);
    expect(missed.conversionRule.type).toBe('PURCHASE');
    expect(credited.status).toBe('ATTRIBUTED');
    expect(credited.conversionRule.postClickAttributionWindowSize).toBe(365);
    expect(missed.conversionRule.viewThroughAttributionWindowSize).toBe(7);
    expect(credited.conversionRule.viewThroughAttributionWindowSize).toBe(7);
  });

  it('accepts dedup and low match instead of dropping them', () => {
    const deduped = evaluateCapiSimulation({
      ...baseInput,
      insightTagFiredSameEventId: true,
      daysSinceTouchpoint: 20,
      uploadLagDays: 1,
      postClickAttributionWindowDays: 90,
    });
    const low = evaluateCapiSimulation({
      ...baseInput,
      daysSinceTouchpoint: 20,
      uploadLagDays: 1,
      postClickAttributionWindowDays: 90,
      hasLiFatId: false,
      crmCachedLiFatId: false,
      hasLeadUrn: false,
      hasWorkEmail: true,
      hasPersonalEmail: false,
      hasPhoneNumber: false,
      hasFirstLastName: false,
      insightTagFiredSameEventId: false,
    });
    expect(deduped.status).toBe('ACCEPTED_DEDUPLICATED');
    expect(deduped.httpStatus).toBe(201);
    expect(low.status).toBe('ACCEPTED_LOW_MATCH');
    expect(low.httpStatus).toBe(201);
    expect(low.estimatedMatchProbability).toBe(25);
  });

  it('places the lead URN on user.lead and the phone on SHA256_PHONE', () => {
    const payload = buildCapiPayload(
      {
        ...baseInput,
        hasLeadUrn: true,
        hasPhoneNumber: true,
        hasWorkEmail: true,
        hasPersonalEmail: false,
        hasLiFatId: true,
      },
      true
    );
    expect(payload.user.lead).toBe(IDENTIFIER_EXAMPLES.leadUrn);
    expect(payload.user.userIds.map((id) => id.idType)).toEqual([
      'LINKEDIN_FIRST_PARTY_ADS_TRACKING_UUID',
      'SHA256_EMAIL',
      'SHA256_PHONE',
    ]);
    expect(payload.user.userIds.find((id) => id.idType === 'SHA256_PHONE')?.idValue).toBe(
      IDENTIFIER_EXAMPLES.phone.sha256
    );
    expect(JSON.stringify(payload)).not.toContain('LEAD_GEN_FORM_RESPONSE_URN');
    expect(JSON.stringify(payload)).not.toContain('ACXIOM_ID');
  });
});

describe('audience floor and development tier', () => {
  it('blocks inclusion and exclusion segments under 300 matched members', () => {
    const metrics = calculateStageMetrics(INITIAL_TARGET_ACCOUNTS, {
      mode: 'API_NATIVE',
      engagementThreshold: 4,
      monthlyBudget: 45000,
      avgCommitteeSize: 22,
      tierCounts: { TIER_1: 24, TIER_2: 34, TIER_3: 22 },
    });
    const pipeline = metrics.find((stage) => stage.state === 'IN_PIPELINE');
    const suppressed = metrics.find((stage) => stage.state === 'SUPPRESSED');
    expect(pipeline?.estimatedMatchedMembers).toBeLessThan(300);
    expect(pipeline?.deliveryStatus).toBe('DELIVERY_BLOCKED');
    expect(suppressed?.estimatedMatchedMembers).toBeLessThan(300);
    expect(suppressed?.deliveryStatus).toBe('DELIVERY_BLOCKED');
  });

  it('marks a large enough exclusion segment as excluded', () => {
    const metrics = calculateStageMetrics(INITIAL_TARGET_ACCOUNTS, {
      mode: 'API_NATIVE',
      engagementThreshold: 3,
      monthlyBudget: 25000,
      avgCommitteeSize: 40,
      tierCounts: { TIER_1: 80, TIER_2: 80, TIER_3: 80 },
    });
    const suppressed = metrics.find((stage) => stage.state === 'SUPPRESSED');
    expect(suppressed!.estimatedMatchedMembers).toBeGreaterThanOrEqual(300);
    expect(suppressed?.deliveryStatus).toBe('EXCLUDED');
  });

  it('allows edits on 5 development-tier accounts and blocks the 6th', () => {
    expect(evaluateDevTierWriteGuard(5).allowed).toBe(true);
    expect(evaluateDevTierWriteGuard(6).allowed).toBe(false);
    expect(evaluateDevTierWriteGuard(6).limit).toBe(LINKEDIN_CONSTANTS.DEV_TIER_WRITE_ACCOUNT_LIMIT);
  });
});

describe('developer app 227472654', () => {
  const ctx = {
    activeWriteAccounts: 3,
    testAdAccountsCreated: 0,
    dmpSegmentCount: 4,
    capiInput: { ...CAPI_PRESETS[0].input },
  };

  it('streams company and contact lists and website retargeting on Matched Audiences Default', () => {
    const company = planAccessCall('company-list', ctx);
    const contact = planAccessCall('contact-list', ctx);
    const site = planAccessCall('website-retargeting', ctx);
    expect(company.traces.every((trace) => trace.policyStatus === 'PASS')).toBe(true);
    expect(company.traces[1]?.endpoint).toContain('/companies');
    expect(contact.traces[1]?.endpoint).toContain('/users');
    expect(contact.traces[1]?.payload).toEqual(
      expect.objectContaining({
        elements: [
          expect.objectContaining({
            userIds: [expect.objectContaining({ idType: 'SHA256_EMAIL' })],
          }),
        ],
      })
    );
    expect(site.traces.map((trace) => trace.endpoint).join(' ')).toContain('adPageSets');
    expect(site.traces[1]?.payload).toEqual(expect.objectContaining({ type: 'RETARGETING' }));
  });

  it('blocks the 1001st segment, a production ad account, lead reads with only rw_ads, and Ad Library writes', () => {
    expect(planAccessCall('segment-cap', ctx).traces[0]).toMatchObject({
      httpStatus: 429,
      policyStatus: 'BLOCKED',
    });
    expect(planAccessCall('segment-cap', ctx).traces[0]?.response.code).toBe('SEGMENT_LIMIT_EXCEEDED');
    expect(planAccessCall('create-production-account', ctx).traces[0]?.httpStatus).toBe(403);
    expect(planAccessCall('leads-with-rw-ads', ctx).traces[0]?.response.message).toContain(
      'leadFormResponses'
    );
    expect(planAccessCall('ad-library-write', ctx).traces[0]?.policyStatus).toBe('BLOCKED');
    expect(planAccessCall('ad-library-search', ctx).traces[0]?.httpStatus).toBe(200);
    expect(planAccessCall('export-members', ctx).traces[0]?.summary).toContain('Matched Audiences');
  });

  it('allows one test ad account and blocks the second, and still reports when the edit cap is exceeded', () => {
    const first = planAccessCall('create-test-account', ctx);
    expect(first.traces[0]?.httpStatus).toBe(201);
    expect(first.testAdAccountsCreated).toBe(1);
    const second = planAccessCall('create-test-account', {
      ...ctx,
      testAdAccountsCreated: 1,
    });
    expect(second.traces[0]?.policyStatus).toBe('BLOCKED');

    const overCap = planAccessCall('sponsor-post', { ...ctx, activeWriteAccounts: 6 });
    expect(overCap.traces[0]?.policyStatus).toBe('BLOCKED');
    const withinCap = planAccessCall('sponsor-post', ctx);
    expect(withinCap.traces[0]?.httpStatus).toBe(201);
    const report = planAccessCall('member-company-report', { ...ctx, activeWriteAccounts: 6 });
    expect(report.traces[0]?.policyStatus).toBe('PASS');
    expect(report.traces[0]?.endpoint).toContain('pivot=MEMBER_COMPANY');
  });

  it('rejects a 95-day-old conversion without treating that as a missing Conversions tier', () => {
    const stale = planAccessCall('stale-conversion', ctx);
    expect(stale.traces[0]?.httpStatus).toBe(400);
    expect(stale.traces[0]?.summary).toContain('not a missing tier');
  });
});

describe('closed-loop plan', () => {
  it('keeps a manual purchase on the API 30-day click default and a closed-loop purchase on 365', () => {
    const metrics = calculateStageMetrics(INITIAL_TARGET_ACCOUNTS, {
      mode: 'API_NATIVE',
      engagementThreshold: 4,
      monthlyBudget: 45000,
      avgCommitteeSize: 22,
      tierCounts: { TIER_1: 24, TIER_2: 34, TIER_3: 22 },
    });
    const plan = calculateRoiAndDemandFlow(
      { ...INITIAL_ROI_INPUT, salesCycleDays: 145, crmSyncLagDays: 7, apiStreamingSuppression: true },
      {
        mode: 'API_NATIVE',
        engagementThreshold: 4,
        monthlyBudget: 45000,
        avgCommitteeSize: 22,
        tierCounts: { TIER_1: 24, TIER_2: 34, TIER_3: 22 },
      },
      metrics
    );
    expect(plan.manualAttributionBlockedReason).toContain('30-day');
    expect(plan.manualMatchRatePct).toBe(0);
    expect(plan.apiMatchRatePct).toBeGreaterThan(0);
  });
});
