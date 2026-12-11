import type {
  CapiSimulationInput,
  CapiSimulationResult,
  CapiVerdict,
  ConversionType,
  LinkedInCapiPayload,
  LinkedInUserIdentifier,
  SignalHealthFactor,
} from '../types';
import {
  EXTENDED_LOOKBACK_CONVERSION_TYPES,
  LINKEDIN_CONSTANTS,
} from './constants';

/** Deterministic realistic SHA-256 hashes representing normalized lowercase emails */
const SIMULATED_WORK_EMAIL_SHA256 =
  '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08';
const SIMULATED_PERSONAL_EMAIL_SHA256 =
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const SIMULATED_LI_FAT_ID = 'd8e3c15b-99f2-44df-b4a1-0283cbe54f82';
const SIMULATED_LEAD_URN = 'urn:li:fs_leadGenFormResponse:1009823746';

export function getApplicableLookbackDays(conversionType: ConversionType): number {
  return EXTENDED_LOOKBACK_CONVERSION_TYPES.includes(conversionType)
    ? LINKEDIN_CONSTANTS.CAPI_EXTENDED_LOOKBACK_DAYS
    : LINKEDIN_CONSTANTS.CAPI_STANDARD_LOOKBACK_DAYS;
}

export function buildCapiPayload(
  input: CapiSimulationInput,
  liFatIdUsable: boolean
): LinkedInCapiPayload {
  const userIds: LinkedInUserIdentifier[] = [];

  if (input.hasLiFatId && liFatIdUsable) {
    userIds.push({
      idType: 'LINKEDIN_FIRST_PARTY_ADS_TRACKING_UUID',
      idValue: SIMULATED_LI_FAT_ID,
    });
  }

  if (input.hasLeadUrn) {
    userIds.push({
      idType: 'LEAD_GEN_FORM_RESPONSE_URN',
      idValue: SIMULATED_LEAD_URN,
    });
  }

  if (input.hasPersonalEmail) {
    userIds.push({
      idType: 'SHA256_EMAIL',
      idValue: SIMULATED_PERSONAL_EMAIL_SHA256,
    });
  }

  if (input.hasWorkEmail) {
    userIds.push({
      idType: 'SHA256_EMAIL',
      idValue: SIMULATED_WORK_EMAIL_SHA256,
    });
  }

  if (input.hasPhoneNumber) {
    userIds.push({
      idType: 'ACXIOM_ID',
      idValue: 'sha256_phone_4c9f71b2a08e3d19a4f67c218d4e9012',
    });
  }

  const nowMs = Date.now();
  const conversionHappenedAt =
    nowMs - input.uploadLagDays * 24 * 60 * 60 * 1000;

  const eventId = input.insightTagFiredSameEventId
    ? 'shared_insight_capi_evt_enterprise_741'
    : `crm_opp_${input.conversionType.toLowerCase()}_d${input.daysSinceTouchpoint}`;

  const payload: LinkedInCapiPayload = {
    conversion: 'urn:lla:llaPartnerConversion:789456123',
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
    },
  };

  return payload;
}

/**
 * Pure deterministic LinkedIn CAPI attribution and signal health evaluator.
 * Strictly enforces LinkedIn 30d cookie TTL, 90d upload cutoff, 180d/365d lookback,
 * multi-key deterministic match probability, and Insight Tag deduplication.
 */
export function evaluateCapiSimulation(
  input: CapiSimulationInput
): CapiSimulationResult {
  const applicableLookbackDays = getApplicableLookbackDays(input.conversionType);
  const cookieExpired =
    input.daysSinceTouchpoint > LINKEDIN_CONSTANTS.LI_FAT_ID_COOKIE_TTL_DAYS;

  // li_fat_id survives past Day 30 ONLY when cached server-side in a CRM/CDP (valid up to 365 days)
  const liFatIdUsable =
    input.hasLiFatId &&
    (!cookieExpired ||
      (input.crmCachedLiFatId &&
        input.daysSinceTouchpoint <=
          LINKEDIN_CONSTANTS.LI_FAT_ID_SERVER_CACHE_TTL_DAYS));

  // Compute probabilistic match coverage across attached keys (complementary union)
  let missProbability = 1.0;

  if (liFatIdUsable) {
    missProbability *= 1 - 0.96;
  }
  if (input.hasLeadUrn) {
    missProbability *= 1 - 0.98;
  }
  if (input.hasPersonalEmail) {
    missProbability *= 1 - 0.82;
  }
  if (input.hasWorkEmail) {
    missProbability *= 1 - 0.25;
  }
  if (input.hasPhoneNumber) {
    missProbability *= 1 - 0.35;
  }
  if (input.hasFirstLastName) {
    missProbability *= 1 - 0.22;
  }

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

  // Compute Signal Health Score (0-100) across 4 marketing dimensions
  const healthFactors: SignalHealthFactor[] = [];

  // 1. Click / Lead Form ID Persistence (max 40 pts)
  let idPoints = 0;
  let idStatus: SignalHealthFactor['status'] = 'CRITICAL';
  let idDetail = 'No LinkedIn click ID or Lead Gen Form ID is connected.';
  if (liFatIdUsable && input.hasLeadUrn) {
    idPoints = 40;
    idStatus = 'GOOD';
    idDetail = 'Both LinkedIn Click ID and Lead Form ID are active for near-100% matching.';
  } else if (liFatIdUsable || input.hasLeadUrn) {
    idPoints = 34;
    idStatus = 'GOOD';
    idDetail = liFatIdUsable
      ? cookieExpired
        ? 'Click ID saved in your CRM rescued attribution well past Day 30.'
        : 'LinkedIn Click ID is active within the 30-day browser cookie window.'
      : 'Native LinkedIn Lead Gen Form ID matches buyers reliably without browser cookies.';
  } else if (input.hasLiFatId && cookieExpired && !input.crmCachedLiFatId) {
    idPoints = 4;
    idStatus = 'CRITICAL';
    idDetail = 'The browser cookie expired on Day 30 because the click ID was not saved in your CRM.';
  }
  healthFactors.push({
    label: 'LinkedIn Buyer Tracking ID',
    points: idPoints,
    maxPoints: 40,
    status: idStatus,
    detail: idDetail,
  });

  // 2. Contact Info Match Coverage (max 25 pts)
  let piiPoints = 0;
  let piiStatus: SignalHealthFactor['status'] = 'CRITICAL';
  let piiDetail = 'No customer email or contact details are attached.';
  if (input.hasPersonalEmail) {
    piiPoints += 17;
  }
  if (input.hasWorkEmail) {
    piiPoints += 4;
  }
  if (input.hasPhoneNumber) {
    piiPoints += 2;
  }
  if (input.hasFirstLastName) {
    piiPoints += 2;
  }
  piiPoints = Math.min(25, piiPoints);
  if (piiPoints >= 17) {
    piiStatus = 'GOOD';
    piiDetail = 'Personal email address provides strong overlap with LinkedIn profiles (~82%).';
  } else if (piiPoints > 0) {
    piiStatus = 'WARN';
    piiDetail =
      'Work email alone only matches ~25% of LinkedIn members, since most sign up with personal email.';
  }
  healthFactors.push({
    label: 'Customer Contact Match',
    points: piiPoints,
    maxPoints: 25,
    status: piiStatus,
    detail: piiDetail,
  });

  // 3. CRM Sync Speed vs 90-Day Limit (max 25 pts)
  let freshPoints = 0;
  let freshStatus: SignalHealthFactor['status'] = 'CRITICAL';
  let freshDetail = `Uploading ${input.uploadLagDays} days late misses LinkedIn's strict 90-day cutoff.`;
  if (input.uploadLagDays <= 7) {
    freshPoints = 25;
    freshStatus = 'GOOD';
    freshDetail = `Fast CRM sync (${input.uploadLagDays}d) feeds fresh win data back into ad targeting.`;
  } else if (input.uploadLagDays <= 30) {
    freshPoints = 20;
    freshStatus = 'GOOD';
    freshDetail = `Regular sync cadence (${input.uploadLagDays}d lag, safely inside the 90-day limit).`;
  } else if (input.uploadLagDays <= LINKEDIN_CONSTANTS.CAPI_MAX_UPLOAD_CUTOFF_DAYS) {
    freshPoints = 11;
    freshStatus = 'WARN';
    freshDetail = `Slow upload (${input.uploadLagDays}d lag) is approaching LinkedIn's 90-day rejection cutoff.`;
  }
  healthFactors.push({
    label: 'CRM Sync Speed',
    points: freshPoints,
    maxPoints: 25,
    status: freshStatus,
    detail: freshDetail,
  });

  // 4. Double-Counting Protection (max 10 pts)
  healthFactors.push({
    label: 'Double-Counting Protection',
    points: 10,
    maxPoints: 10,
    status: 'GOOD',
    detail: input.insightTagFiredSameEventId
      ? 'Website tag and CRM share a matching deal ID, preventing inflated conversion counts.'
      : 'Unique deal ID attached so conversions are never counted twice.',
  });

  const signalHealthScore = healthFactors.reduce((sum, f) => sum + f.points, 0);

  // Verdict Decision Tree (Strict Platform Policy Order)
  const reasons: string[] = [];
  let status: CapiVerdict = 'ATTRIBUTED';
  let httpStatus = 201;
  let remediationAdvice =
    'Strong setup. Keep saving LinkedIn click IDs inside your CRM and syncing deal stages automatically within 24 hours.';

  if (input.uploadLagDays > LINKEDIN_CONSTANTS.CAPI_MAX_UPLOAD_CUTOFF_DAYS) {
    status = 'REJECTED_90D_UPLOAD_LIMIT';
    httpStatus = 400;
    reasons.push(
      `This deal was sent to LinkedIn ${input.uploadLagDays} days after it happened—past LinkedIn's strict ${LINKEDIN_CONSTANTS.CAPI_MAX_UPLOAD_CUTOFF_DAYS}-day upload limit.`
    );
    reasons.push(
      'Even though the sales cycle is valid, LinkedIn automatically rejects deal updates uploaded more than 90 days late.'
    );
    remediationAdvice =
      'Replace quarterly manual spreadsheet uploads with an automated CRM sync (HubSpot or Salesforce) so closed deals reach LinkedIn within 24 hours.';
  } else if (input.daysSinceTouchpoint > applicableLookbackDays) {
    status = 'OUTSIDE_LOOKBACK_WINDOW';
    httpStatus = 200;
    reasons.push(
      `This deal closed on Day ${input.daysSinceTouchpoint}, which is outside LinkedIn's ${applicableLookbackDays}-day tracking window for this conversion goal.`
    );
    if (applicableLookbackDays === LINKEDIN_CONSTANTS.CAPI_STANDARD_LOOKBACK_DAYS) {
      reasons.push(
        'Website visits and content downloads only track up to 180 days, whereas sales milestones track for a full 365 days.'
      );
      remediationAdvice =
        'Track your CRM pipeline milestones as Qualified Leads or Closed-Won Purchases instead of standard web events to unlock the full 365-day tracking window.';
    } else {
      reasons.push(
        'More than 365 days have passed since the buyer’s initial LinkedIn ad interaction.'
      );
      remediationAdvice =
        'Send earlier milestones (Qualified Lead and Proposal) to LinkedIn so campaigns still get credit and optimization signals during year-long sales cycles.';
    }
  } else if (estimatedMatchProbability < 30) {
    status = 'DROPPED_LOW_MATCH';
    httpStatus = 201;
    if (!hasAnyUsableKey) {
      reasons.push(
        'LinkedIn could not match this buyer because no valid tracking ID or contact information remained.'
      );
      if (input.hasLiFatId && cookieExpired && !input.crmCachedLiFatId) {
        reasons.push(
          `The browser cookie expired on Day ${LINKEDIN_CONSTANTS.LI_FAT_ID_COOKIE_TTL_DAYS} and wasn't saved in your CRM.`
        );
      }
      remediationAdvice =
        'Ask your RevOps team to save LinkedIn’s click ID in a hidden CRM field on Day 1 (extending its life to 365 days), or use LinkedIn Lead Gen Forms.';
    } else {
      reasons.push(
        `LinkedIn received the deal, but match accuracy is very low (~${estimatedMatchProbability}%), meaning ~${100 - estimatedMatchProbability}% of similar deals go uncredited.`
      );
      if (input.hasWorkEmail && !input.hasPersonalEmail) {
        reasons.push(
          'Only a corporate email was sent—most senior executives register their LinkedIn profiles with a personal email address.'
        );
      }
      if (input.hasLiFatId && cookieExpired && !input.crmCachedLiFatId) {
        reasons.push(
          'The browser cookie expired on Day 30 because it was not saved in your CRM.'
        );
      }
      remediationAdvice =
        'Store LinkedIn’s click ID inside your CRM when prospects first visit your site, or connect native LinkedIn Lead Gen Forms to jump above 95% match accuracy.';
    }
  } else if (input.insightTagFiredSameEventId) {
    status = 'DEDUPLICATED_BY_INSIGHT_TAG';
    httpStatus = 200;
    reasons.push(
      'Both your website tracking tag and your CRM reported this exact conversion.'
    );
    reasons.push(
      'LinkedIn recognized the shared ID and automatically removed the duplicate so your ROAS report stays accurate.'
    );
    remediationAdvice =
      'Working exactly as intended. Pairing website tracking with automated CRM sync gives you maximum coverage without inflating reported pipeline.';
  } else {
    status = 'ATTRIBUTED';
    httpStatus = 201;
    reasons.push(
      `Deal closed on Day ${input.daysSinceTouchpoint}, safely inside LinkedIn's ${applicableLookbackDays}-day tracking window.`
    );
    reasons.push(
      `Synced within ${input.uploadLagDays} day${input.uploadLagDays === 1 ? '' : 's'}—well ahead of the 90-day upload cutoff.`
    );
    if (liFatIdUsable && cookieExpired) {
      reasons.push(
        'Even though the browser cookie expired on Day 30, saving the click ID in your CRM kept attribution intact.'
      );
    } else if (input.hasLeadUrn && cookieExpired) {
      reasons.push(
        'Using LinkedIn’s native Lead Gen Form completely bypassed browser cookie expiration.'
      );
    }
    if (estimatedMatchProbability < 75) {
      remediationAdvice =
        'Deal is credited, though you can boost match coverage even higher by saving LinkedIn click IDs in your CRM or using Lead Gen Forms.';
    }
  }

  const generatedPayload = buildCapiPayload(input, liFatIdUsable);

  return {
    status,
    httpStatus,
    applicableLookbackDays,
    cookieExpired,
    liFatIdUsable,
    estimatedMatchProbability,
    signalHealthScore,
    healthFactors,
    reasons,
    remediationAdvice,
    generatedPayload,
  };
}
