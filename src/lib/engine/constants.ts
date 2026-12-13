import type { ConversionType } from '../types';

/**
 * Platform values checked against LinkedIn Marketing API docs through version 202611.
 * Match-rate weights and the health score are simulator estimates and are named as such.
 */
export const LINKEDIN_CONSTANTS = {
  MATCHED_AUDIENCE_MIN_MEMBERS: 300,
  LI_FAT_ID_COOKIE_TTL_DAYS: 30,
  LI_FAT_ID_SERVER_CACHE_TTL_DAYS: 365,
  /** conversionHappenedAt older than this is the only hard ingestion rejection. */
  CAPI_MAX_UPLOAD_CUTOFF_DAYS: 90,
  /**
   * postClickAttributionWindowSize when POST /rest/conversions omits it.
   * This planner starts here. Campaign Manager starts at 90.
   */
  DEFAULT_POST_CLICK_WINDOW_DAYS: 30,
  /** viewThroughAttributionWindowSize when POST /rest/conversions omits it. */
  DEFAULT_VIEW_THROUGH_WINDOW_DAYS: 7,
  /** Campaign Manager default click window for most conversions. Help a426359. */
  CAMPAIGN_MANAGER_POST_CLICK_WINDOW_DAYS: 90,
  /** Campaign Manager default view window for most conversions. Help a426359. */
  CAMPAIGN_MANAGER_VIEW_THROUGH_WINDOW_DAYS: 90,
  DEV_TIER_WRITE_ACCOUNT_LIMIT: 5,
  DEV_TIER_TEST_ACCOUNT_CREATE_LIMIT: 1,
  API_PROTOCOL_VERSION: '2.0.0',
  /** SHA256_PHONE requires 202611 or later. 202601 sunsets 15 Jan 2027. */
  API_VERSIONING_HEADER: '202611',
  /** Simulator assumption used only to size audiences. Not a LinkedIn match guarantee. */
  ESTIMATED_MATCH_RATE: 0.7,
  /** Simulator heuristic. LinkedIn accepts the event and reports match quality separately. */
  SIMULATOR_LOW_MATCH_THRESHOLD: 30,
  DAYS_PER_MONTH: 30.5,
  MANUAL_CSV_CYCLE_DAYS: 7,
  MANUAL_AVG_EXPOSURE_DAYS: 3.5,
  EXAMPLE_AD_ACCOUNT_ID: '50819204',
  EXAMPLE_AD_ACCOUNT_URN: 'urn:li:sponsoredAccount:50819204',
  EXAMPLE_CONVERSION_URN: 'urn:lla:llaPartnerConversion:789456123',
} as const;

/** Documented post-click windows for conversion types that cannot use 180 or 365. */
export const STANDARD_POST_CLICK_WINDOWS = [1, 7, 30, 90] as const;

/** View-through windows for conversion types that cannot use 180 or 365. */
export const VIEW_THROUGH_WINDOWS = [1, 7, 30, 90] as const;

/**
 * Documented post-click windows for SUBMIT_APPLICATION, PURCHASE, ADD_TO_CART,
 * QUALIFIED_LEAD, LEAD, MARKETING_QUALIFIED_LEAD, and SALES_QUALIFIED_LEAD.
 */
export const EXTENDED_POST_CLICK_WINDOWS = [1, 7, 30, 90, 180, 365] as const;

export const EXTENDED_WINDOW_CONVERSION_TYPES: readonly ConversionType[] = [
  'SUBMIT_APPLICATION',
  'PURCHASE',
  'ADD_TO_CART',
  'QUALIFIED_LEAD',
  'LEAD',
  'MARKETING_QUALIFIED_LEAD',
  'SALES_QUALIFIED_LEAD',
] as const;

export const STANDARD_WINDOW_CONVERSION_TYPES: readonly ConversionType[] = [
  'KEY_PAGE_VIEW',
  'DOWNLOAD',
  'SIGN_UP',
  'APPLY_JOB',
] as const;

export interface ConversionTypeMeta {
  label: string;
  /** Plain-language description of the official enum. */
  description: string;
  allowsExtendedWindow: boolean;
}

export const CONVERSION_TYPE_META: Record<ConversionType, ConversionTypeMeta> = {
  KEY_PAGE_VIEW: {
    label: 'Key Page View',
    description: 'Important page or screen view. Maximum post-click window is 90 days.',
    allowsExtendedWindow: false,
  },
  DOWNLOAD: {
    label: 'Download',
    description: 'File download. Maximum post-click window is 90 days.',
    allowsExtendedWindow: false,
  },
  SIGN_UP: {
    label: 'Sign Up',
    description: 'Sign-up. Maximum post-click window is 90 days.',
    allowsExtendedWindow: false,
  },
  APPLY_JOB: {
    label: 'Job Application',
    description: 'Job application (APPLY_JOB). Maximum post-click window is 90 days.',
    allowsExtendedWindow: false,
  },
  LEAD: {
    label: 'Lead',
    description: 'Lead. Post-click window may be set to 180 or 365 days.',
    allowsExtendedWindow: true,
  },
  QUALIFIED_LEAD: {
    label: 'Qualified Lead',
    description: 'Qualified lead. Post-click window may be set to 180 or 365 days.',
    allowsExtendedWindow: true,
  },
  MARKETING_QUALIFIED_LEAD: {
    label: 'Marketing Qualified Lead',
    description: 'Available since version 202608. Post-click window may be 180 or 365 days.',
    allowsExtendedWindow: true,
  },
  SALES_QUALIFIED_LEAD: {
    label: 'Sales Qualified Lead',
    description: 'Available since version 202608. Post-click window may be 180 or 365 days.',
    allowsExtendedWindow: true,
  },
  PURCHASE: {
    label: 'Purchase / Closed-Won',
    description: 'Purchase. Post-click window may be set to 180 or 365 days.',
    allowsExtendedWindow: true,
  },
  ADD_TO_CART: {
    label: 'Add to Cart',
    description: 'Add to cart. Post-click window may be set to 180 or 365 days.',
    allowsExtendedWindow: true,
  },
  SUBMIT_APPLICATION: {
    label: 'Submit Application',
    description: 'Application submitted. Post-click window may be set to 180 or 365 days.',
    allowsExtendedWindow: true,
  },
};

export function allowedPostClickWindows(conversionType: ConversionType): readonly number[] {
  return EXTENDED_WINDOW_CONVERSION_TYPES.includes(conversionType)
    ? EXTENDED_POST_CLICK_WINDOWS
    : STANDARD_POST_CLICK_WINDOWS;
}

export function maxPostClickWindowDays(conversionType: ConversionType): number {
  const windows = allowedPostClickWindows(conversionType);
  return windows[windows.length - 1];
}

/** Snap a requested window onto a value LinkedIn accepts for this conversion type. */
export function clampPostClickWindow(conversionType: ConversionType, days: number): number {
  const allowed = allowedPostClickWindows(conversionType);
  if (allowed.includes(days)) return days;
  const fallback = [...allowed].reverse().find((value) => value <= days);
  return fallback ?? LINKEDIN_CONSTANTS.DEFAULT_POST_CLICK_WINDOW_DAYS;
}

/** View-through windows. Extended types may also use 180 and 365, same as the click window. */
export function allowedViewThroughWindows(conversionType?: ConversionType): readonly number[] {
  if (conversionType && EXTENDED_WINDOW_CONVERSION_TYPES.includes(conversionType)) {
    return EXTENDED_POST_CLICK_WINDOWS;
  }
  return VIEW_THROUGH_WINDOWS;
}

/** Snap a view-through window onto a value LinkedIn accepts for this conversion type. */
export function clampViewThroughWindow(days: number, conversionType?: ConversionType): number {
  const allowed = allowedViewThroughWindows(conversionType);
  if (allowed.includes(days)) return days;
  const fallback = [...allowed].reverse().find((value) => value <= days);
  return fallback ?? LINKEDIN_CONSTANTS.DEFAULT_VIEW_THROUGH_WINDOW_DAYS;
}

/**
 * View-through window on a simulated API conversion rule.
 * An omitted value uses the API default of 7. Campaign Manager defaults to 90.
 * The value is not derived from the click window. 180 and 365 need an extended type.
 */
export function viewThroughWindowDays(requested?: number, conversionType?: ConversionType): number {
  if (requested == null || Number.isNaN(requested)) {
    return LINKEDIN_CONSTANTS.DEFAULT_VIEW_THROUGH_WINDOW_DAYS;
  }
  return clampViewThroughWindow(requested, conversionType);
}

/**
 * Example identifiers and the SHA-256 digests of their normalized forms.
 * Emails: trim, then lowercase. Phone: E.164 digits with the leading + removed.
 * The phone digest is LinkedIn's published example for (650) 555-1212.
 */
export const IDENTIFIER_EXAMPLES = {
  workEmail: {
    label: 'Work email',
    raw: 'User@AcmeGlobal.com ',
    normalized: 'user@acmeglobal.com',
    sha256: 'd1c13432a9c20004081c8faace213550ebc8f1e07fe8a15d07ebc1be43a76736',
  },
  personalEmail: {
    label: 'Personal email',
    raw: 'Elena.Rostova@Gmail.com ',
    normalized: 'elena.rostova@gmail.com',
    sha256: 'db4825bf19127af8cb2b365da7e73131e8aa40d8bdb08acbe25f9e812c204291',
  },
  phone: {
    label: 'Phone',
    raw: '(650) 555-1212',
    normalized: '16505551212',
    sha256: 'e323ec626319ca94ee8bff2e4c87cf613be6ea19919ed1364124e16807ab3176',
  },
  liFatId: 'df5gf5-gh6t7-ph4j7h-fgf6n1',
  leadUrn: 'urn:li:leadGenFormResponse:8f7356abcd9-8d5c-49ca-931b-513123abc9-4',
} as const;

export const STAGE_METADATA = {
  COLD: {
    label: 'Cold / Awareness',
    subtitle: 'Reaching target accounts with brand and category ads',
    segmentUrn: 'urn:li:dmpSegment:4019281',
    segmentId: '4019281',
  },
  ENGAGED: {
    label: 'Engaged / Evaluation',
    subtitle: 'Moved after buying-committee engagement crosses your threshold',
    segmentUrn: 'urn:li:dmpSegment:4019282',
    segmentId: '4019282',
  },
  IN_PIPELINE: {
    label: 'In-Pipeline / Active Deals',
    subtitle: 'Open opportunities and Lead Gen Form responses',
    segmentUrn: 'urn:li:dmpSegment:4019283',
    segmentId: '4019283',
  },
  SUPPRESSED: {
    label: 'Suppressed / Closed',
    subtitle: 'Exclusion audience for won or disqualified accounts',
    segmentUrn: 'urn:li:dmpSegment:4019289',
    segmentId: '4019289',
  },
} as const;

export function companySegmentPath(segmentId: string): string {
  return `/rest/dmpSegments/${segmentId}/companies`;
}

export function memberCompanyAnalyticsPath(): string {
  const account = encodeURIComponent(LINKEDIN_CONSTANTS.EXAMPLE_AD_ACCOUNT_URN);
  return (
    '/rest/adAnalytics?q=analytics&pivot=MEMBER_COMPANY&timeGranularity=ALL' +
    '&dateRange=(start:(year:2026,month:11,day:1),end:(year:2026,month:12,day:11))' +
    `&accounts=List(${account})` +
    '&fields=impressions,clicks,landingPageClicks,reactions,shares,costInLocalCurrency,pivotValues'
  );
}

export function dmpSegmentsByAccountPath(): string {
  const account = encodeURIComponent(LINKEDIN_CONSTANTS.EXAMPLE_AD_ACCOUNT_URN);
  return `/rest/dmpSegments?q=account&account=${account}`;
}

/** Ad Library is a vetted research API. One advertiser per criteria search. */
export function adLibrarySearchPath(advertiser: string): string {
  return (
    '/rest/adLibrary?q=criteria' +
    `&advertiser=${encodeURIComponent(advertiser)}` +
    '&countries=(value:List(urn%3Ali%3Acountry%3AUS))' +
    '&dateRange=(start:(day:1,month:10,year:2026),end:(day:11,month:12,year:2026))' +
    '&start=0&count=25'
  );
}

export function leadFormResponsesPath(): string {
  const account = encodeURIComponent(LINKEDIN_CONSTANTS.EXAMPLE_AD_ACCOUNT_URN);
  return (
    '/rest/leadFormResponses?q=owner' +
    `&owner=(sponsoredAccount:${account})` +
    '&leadType=(leadType:SPONSORED)&limitedToTestLeads=false'
  );
}

export function creativesCollectionPath(): string {
  return `/rest/adAccounts/${LINKEDIN_CONSTANTS.EXAMPLE_AD_ACCOUNT_ID}/creatives`;
}
