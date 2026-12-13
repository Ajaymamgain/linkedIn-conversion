import type {
  CapiSimulationInput,
  CapiSimulationResult,
  CapiVerdict,
  IdentifierNormalizationExample,
  LinkedInCapiPayload,
  LinkedInConversionRule,
  LinkedInUserIdentifier,
  SignalHealthFactor,
} from '../types';
import {
  IDENTIFIER_EXAMPLES,
  LINKEDIN_CONSTANTS,
  clampPostClickWindow,
  maxPostClickWindowDays,
  viewThroughWindowDays,
} from './constants';

export function resolvePostClickWindow(input: CapiSimulationInput): number {
  return clampPostClickWindow(input.conversionType, input.postClickAttributionWindowDays);
}

export function buildConversionRule(input: CapiSimulationInput): LinkedInConversionRule {
  const postClick = resolvePostClickWindow(input);
  return {
    name: `CAPI ${input.conversionType}`,
    account: LINKEDIN_CONSTANTS.EXAMPLE_AD_ACCOUNT_URN,
    conversionMethod: 'CONVERSIONS_API',
    postClickAttributionWindowSize: postClick,
    viewThroughAttributionWindowSize: viewThroughWindowDays(),
    attributionType: 'LAST_TOUCH_BY_CAMPAIGN',
    type: input.conversionType,
  };
}

export function buildNormalization(input: CapiSimulationInput): IdentifierNormalizationExample[] {
  return [
    { ...IDENTIFIER_EXAMPLES.workEmail, included: input.hasWorkEmail },
    { ...IDENTIFIER_EXAMPLES.personalEmail, included: input.hasPersonalEmail },
    { ...IDENTIFIER_EXAMPLES.phone, included: input.hasPhoneNumber },
  ];
}

export function buildCapiPayload(
  input: CapiSimulationInput,
  liFatIdUsable: boolean
): LinkedInCapiPayload {
  const userIds: LinkedInUserIdentifier[] = [];

  if (input.hasLiFatId && liFatIdUsable) {
    userIds.push({
      idType: 'LINKEDIN_FIRST_PARTY_ADS_TRACKING_UUID',
      idValue: IDENTIFIER_EXAMPLES.liFatId,
    });
  }

  if (input.hasPersonalEmail) {
    userIds.push({
      idType: 'SHA256_EMAIL',
      idValue: IDENTIFIER_EXAMPLES.personalEmail.sha256,
    });
  }

  if (input.hasWorkEmail) {
    userIds.push({
      idType: 'SHA256_EMAIL',
      idValue: IDENTIFIER_EXAMPLES.workEmail.sha256,
    });
  }

  if (input.hasPhoneNumber) {
    userIds.push({
      idType: 'SHA256_PHONE',
      idValue: IDENTIFIER_EXAMPLES.phone.sha256,
    });
  }

  const nowMs = Date.now();
  const conversionHappenedAt = nowMs - input.uploadLagDays * 24 * 60 * 60 * 1000;

  const eventId = input.insightTagFiredSameEventId
    ? 'shared_insight_capi_evt_enterprise_741'
    : `crm_opp_${input.conversionType.toLowerCase()}_d${input.daysSinceTouchpoint}`;

  return {
    conversion: LINKEDIN_CONSTANTS.EXAMPLE_CONVERSION_URN,
    conversionHappenedAt,
    conversionValue: {
      currencyCode: 'USD',
      amount: input.conversionValue.toFixed(2),
    },
    eventId,
    user: {
      userIds,
      ...(input.hasFirstLastName
        ? {
            userInfo: {
              firstName: 'Elena',
              lastName: 'Rostova',
              companyName: 'Acme Global Systems',
              countryCode: 'US',
            },
          }
        : {}),
      ...(input.hasLeadUrn ? { lead: IDENTIFIER_EXAMPLES.leadUrn } : {}),
    },
  };
}

/**
 * Ingestion follows the Conversions API: the only hard reject modeled here is
 * conversionHappenedAt older than 90 days (HTTP 400).
 * The post-click window is a setting on the conversion rule and changes reporting,
 * not the upload status. Match rate and health score are simulator estimates.
 */
export function evaluateCapiSimulation(input: CapiSimulationInput): CapiSimulationResult {
  const applicableLookbackDays = resolvePostClickWindow(input);
  const maxWindow = maxPostClickWindowDays(input.conversionType);
  const cookieExpired = input.daysSinceTouchpoint > LINKEDIN_CONSTANTS.LI_FAT_ID_COOKIE_TTL_DAYS;

  const liFatIdUsable =
    input.hasLiFatId &&
    (!cookieExpired ||
      (input.crmCachedLiFatId &&
        input.daysSinceTouchpoint <= LINKEDIN_CONSTANTS.LI_FAT_ID_SERVER_CACHE_TTL_DAYS));

  let missProbability = 1;
  if (liFatIdUsable) missProbability *= 1 - 0.96;
  if (input.hasLeadUrn) missProbability *= 1 - 0.98;
  if (input.hasPersonalEmail) missProbability *= 1 - 0.82;
  if (input.hasWorkEmail) missProbability *= 1 - 0.25;
  if (input.hasPhoneNumber) missProbability *= 1 - 0.35;
  if (input.hasFirstLastName) missProbability *= 1 - 0.22;

  const hasAnyUsableKey =
    liFatIdUsable ||
    input.hasLeadUrn ||
    input.hasPersonalEmail ||
    input.hasWorkEmail ||
    input.hasPhoneNumber ||
    input.hasFirstLastName;

  const estimatedMatchProbability = hasAnyUsableKey
    ? Math.min(99, Math.round((1 - missProbability) * 100))
    : 0;

  const healthFactors = buildHealthFactors(input, {
    liFatIdUsable,
    cookieExpired,
    estimatedMatchProbability,
  });
  const signalHealthScore = healthFactors.reduce((sum, factor) => sum + factor.points, 0);

  const reasons: string[] = [];
  let status: CapiVerdict = 'ATTRIBUTED';
  let httpStatus = 201;
  let remediationAdvice =
    'Keep the click ID in the CRM and upload the conversion within 90 days. Set the post-click window on the conversion rule long enough for the sales cycle.';

  if (input.uploadLagDays > LINKEDIN_CONSTANTS.CAPI_MAX_UPLOAD_CUTOFF_DAYS) {
    status = 'REJECTED_90D_UPLOAD_LIMIT';
    httpStatus = 400;
    reasons.push(
      `LinkedIn rejects this upload. conversionHappenedAt is ${input.uploadLagDays} days old, and the Conversions API only accepts events from the past ${LINKEDIN_CONSTANTS.CAPI_MAX_UPLOAD_CUTOFF_DAYS} days.`
    );
    reasons.push(
      'The post-click window on the conversion rule does not override this ingestion check.'
    );
    remediationAdvice =
      'Upload the conversion within 90 days of when it happened. A quarterly spreadsheet that waits past day 90 is rejected even when the click is still inside the attribution window.';
  } else if (input.daysSinceTouchpoint > applicableLookbackDays) {
    status = 'ACCEPTED_OUTSIDE_WINDOW';
    httpStatus = 201;
    reasons.push(
      `The Conversions API accepts this event (HTTP 201). It will not be attributed, because day ${input.daysSinceTouchpoint} is outside the ${applicableLookbackDays}-day post-click window on this conversion rule.`
    );
    reasons.push(
      `An unset API rule defaults to ${LINKEDIN_CONSTANTS.DEFAULT_POST_CLICK_WINDOW_DAYS} days after a click and ${LINKEDIN_CONSTANTS.DEFAULT_VIEW_THROUGH_WINDOW_DAYS} days after a view. Campaign Manager defaults to ${LINKEDIN_CONSTANTS.CAMPAIGN_MANAGER_POST_CLICK_WINDOW_DAYS} and ${LINKEDIN_CONSTANTS.CAMPAIGN_MANAGER_VIEW_THROUGH_WINDOW_DAYS}. This conversion type allows up to ${maxWindow} days after a click. 180 and 365 are available only for LEAD, QUALIFIED_LEAD, MARKETING_QUALIFIED_LEAD, SALES_QUALIFIED_LEAD, PURCHASE, ADD_TO_CART, and SUBMIT_APPLICATION.`
    );
    remediationAdvice =
      maxWindow > applicableLookbackDays
        ? `Create or edit the conversion rule and set postClickAttributionWindowSize to ${maxWindow} if this sales cycle needs it. The event upload itself can stay the same.`
        : `This conversion type cannot use a window longer than ${maxWindow} days. Send an earlier milestone that allows a 365-day window, such as QUALIFIED_LEAD or PURCHASE, if the deal cycle is longer than ${maxWindow} days.`;
  } else if (input.insightTagFiredSameEventId) {
    status = 'ACCEPTED_DEDUPLICATED';
    httpStatus = 201;
    reasons.push(
      'The Conversions API accepts the event. When the Insight Tag and CAPI send the same eventId, LinkedIn counts the conversion once under the Insight Tag rule and removes the duplicate from the CAPI count.'
    );
    reasons.push(
      'Deduplication is a reporting outcome. It is not an HTTP rejection, and it requires a browser conversion rule and a server conversion rule.'
    );
    remediationAdvice =
      'Keep sharing one eventId across the Insight Tag and CAPI. Check Campaign Manager conversion breakdowns to confirm the Insight Tag count is the one that remains.';
  } else if (estimatedMatchProbability < LINKEDIN_CONSTANTS.SIMULATOR_LOW_MATCH_THRESHOLD) {
    status = 'ACCEPTED_LOW_MATCH';
    httpStatus = 201;
    reasons.push(
      `The Conversions API accepts this event. Simulator estimate: about ${estimatedMatchProbability}% of similar events match a member. LinkedIn does not publish this percentage and does not reject the upload for a low match rate.`
    );
    if (input.hasWorkEmail && !input.hasPersonalEmail && !liFatIdUsable && !input.hasLeadUrn) {
      reasons.push(
        'Simulator estimate: a work email alone matches about 25% of members, because many profiles use a personal email. This weight is not a LinkedIn statistic.'
      );
    }
    if (!hasAnyUsableKey) {
      reasons.push('No supported identifier remained on the event, so the simulator estimate is 0%.');
    }
    remediationAdvice =
      'Store li_fat_id in the CRM during the 30-day cookie window, or send the Lead Gen Form response on user.lead. Both are first-party identifiers. A hashed personal email is a stronger contact key than a work email in this simulator.';
  } else {
    status = 'ATTRIBUTED';
    httpStatus = 201;
    reasons.push(
      `Accepted and inside the ${applicableLookbackDays}-day post-click window configured on the conversion rule.`
    );
    reasons.push(
      `Uploaded ${input.uploadLagDays} day${input.uploadLagDays === 1 ? '' : 's'} after the conversion, inside the 90-day ingestion limit.`
    );
    if (liFatIdUsable && cookieExpired) {
      reasons.push(
        'The browser cookie expired after 30 days. The click ID still matches because LinkedIn keeps the li_fat_id mapping for 365 days and this plan stored the value in the CRM.'
      );
    } else if (input.hasLeadUrn && cookieExpired) {
      reasons.push(
        'user.lead carries the Lead Gen Form response URN, so matching does not depend on the browser cookie.'
      );
    }
    reasons.push(
      `Simulator estimate of match rate: ~${estimatedMatchProbability}%. LinkedIn does not publish this figure.`
    );
    if (estimatedMatchProbability < 75) {
      remediationAdvice =
        'The event is accepted and inside the window. The simulator estimate is still below 75%. Add the CRM-stored click ID or the lead URN to raise that estimate.';
    }
  }

  return {
    status,
    ingestionStatus: status === 'REJECTED_90D_UPLOAD_LIMIT' ? 'REJECTED_90D_UPLOAD_LIMIT' : 'ACCEPTED',
    httpStatus,
    applicableLookbackDays,
    maxPostClickWindowDays: maxWindow,
    cookieExpired,
    liFatIdUsable,
    estimatedMatchProbability,
    signalHealthScore,
    healthFactors,
    reasons,
    remediationAdvice,
    generatedPayload: buildCapiPayload(input, liFatIdUsable),
    conversionRule: buildConversionRule(input),
    normalization: buildNormalization(input),
  };
}

function buildHealthFactors(
  input: CapiSimulationInput,
  ctx: { liFatIdUsable: boolean; cookieExpired: boolean; estimatedMatchProbability: number }
): SignalHealthFactor[] {
  const healthFactors: SignalHealthFactor[] = [];

  let idPoints = 0;
  let idStatus: SignalHealthFactor['status'] = 'CRITICAL';
  let idDetail = 'No click ID or Lead Gen Form response is attached.';
  if (ctx.liFatIdUsable && input.hasLeadUrn) {
    idPoints = 40;
    idStatus = 'GOOD';
    idDetail = 'Click ID and user.lead are both present. Simulator estimate, not a LinkedIn score.';
  } else if (ctx.liFatIdUsable || input.hasLeadUrn) {
    idPoints = 34;
    idStatus = 'GOOD';
    idDetail = ctx.liFatIdUsable
      ? ctx.cookieExpired
        ? 'Click ID was saved in the CRM, so it can still match for up to 365 days after the click.'
        : 'Click ID is still inside the 30-day browser cookie window.'
      : 'user.lead is set to a Lead Gen Form response URN.';
  } else if (input.hasLiFatId && ctx.cookieExpired && !input.crmCachedLiFatId) {
    idPoints = 4;
    idStatus = 'CRITICAL';
    idDetail = 'The cookie expired after 30 days and the click ID was not stored in the CRM.';
  }
  healthFactors.push({
    label: 'Click ID and lead URN',
    points: idPoints,
    maxPoints: 40,
    status: idStatus,
    detail: idDetail,
  });

  let piiPoints = 0;
  if (input.hasPersonalEmail) piiPoints += 17;
  if (input.hasWorkEmail) piiPoints += 4;
  if (input.hasPhoneNumber) piiPoints += 2;
  if (input.hasFirstLastName) piiPoints += 2;
  piiPoints = Math.min(25, piiPoints);
  healthFactors.push({
    label: 'Contact identifiers',
    points: piiPoints,
    maxPoints: 25,
    status: piiPoints >= 17 ? 'GOOD' : piiPoints > 0 ? 'WARN' : 'CRITICAL',
    detail:
      piiPoints >= 17
        ? 'Personal email is included. The ~82% weight is a simulator estimate.'
        : piiPoints > 0
          ? 'Work email alone uses a simulator weight of ~25%. LinkedIn does not publish that rate.'
          : 'No email, phone, or name is attached.',
  });

  let freshPoints = 0;
  let freshStatus: SignalHealthFactor['status'] = 'CRITICAL';
  let freshDetail = `Uploading ${input.uploadLagDays} days later is past the 90-day ingestion limit.`;
  if (input.uploadLagDays <= 7) {
    freshPoints = 25;
    freshStatus = 'GOOD';
    freshDetail = `Upload lag is ${input.uploadLagDays} days, inside the 90-day limit.`;
  } else if (input.uploadLagDays <= 30) {
    freshPoints = 20;
    freshStatus = 'GOOD';
    freshDetail = `Upload lag is ${input.uploadLagDays} days, inside the 90-day limit.`;
  } else if (input.uploadLagDays <= LINKEDIN_CONSTANTS.CAPI_MAX_UPLOAD_CUTOFF_DAYS) {
    freshPoints = 11;
    freshStatus = 'WARN';
    freshDetail = `Upload lag is ${input.uploadLagDays} days. Events older than 90 days are rejected.`;
  }
  healthFactors.push({
    label: 'Upload freshness',
    points: freshPoints,
    maxPoints: 25,
    status: freshStatus,
    detail: freshDetail,
  });

  healthFactors.push({
    label: 'eventId dedup',
    points: 10,
    maxPoints: 10,
    status: 'GOOD',
    detail: input.insightTagFiredSameEventId
      ? 'Same eventId as the Insight Tag. LinkedIn counts one conversion in reporting. The CAPI call is still accepted.'
      : 'A distinct eventId is set so this upload will not collapse into another event.',
  });

  return healthFactors;
}
