import type { ConversionType } from '../types';

export const LINKEDIN_CONSTANTS = {
  MATCHED_AUDIENCE_MIN_MEMBERS: 300,
  LI_FAT_ID_COOKIE_TTL_DAYS: 30,
  LI_FAT_ID_SERVER_CACHE_TTL_DAYS: 365,
  CAPI_MAX_UPLOAD_CUTOFF_DAYS: 90,
  CAPI_STANDARD_LOOKBACK_DAYS: 180,
  CAPI_EXTENDED_LOOKBACK_DAYS: 365,
  DEV_TIER_WRITE_ACCOUNT_LIMIT: 5,
  API_PROTOCOL_VERSION: '2.0.0',
  API_VERSIONING_HEADER: '202601',
  ESTIMATED_MATCH_RATE: 0.70,
  DAYS_PER_MONTH: 30.5,
  MANUAL_CSV_CYCLE_DAYS: 7,
  MANUAL_AVG_EXPOSURE_DAYS: 3.5,
} as const;

export const EXTENDED_LOOKBACK_CONVERSION_TYPES: readonly ConversionType[] = [
  'LEAD',
  'QUALIFIED_LEAD',
  'PURCHASE',
  'ADD_TO_CART',
  'JOB_APPLICATION',
] as const;

export const STANDARD_LOOKBACK_CONVERSION_TYPES: readonly ConversionType[] = [
  'PAGE_VIEW',
  'DOWNLOAD',
  'SIGN_UP',
] as const;

export const CONVERSION_TYPE_META: Record<
  ConversionType,
  { label: string; windowDays: number; category: 'Standard (180d)' | 'Extended (365d)' }
> = {
  PAGE_VIEW: { label: 'Page View', windowDays: 180, category: 'Standard (180d)' },
  DOWNLOAD: { label: 'Content Download', windowDays: 180, category: 'Standard (180d)' },
  SIGN_UP: { label: 'Newsletter / Sign Up', windowDays: 180, category: 'Standard (180d)' },
  LEAD: { label: 'Marketing Lead (MQL)', windowDays: 365, category: 'Extended (365d)' },
  QUALIFIED_LEAD: { label: 'Sales Qualified Lead (SQL)', windowDays: 365, category: 'Extended (365d)' },
  PURCHASE: { label: 'Closed-Won / Purchase', windowDays: 365, category: 'Extended (365d)' },
  ADD_TO_CART: { label: 'Pipeline Proposal / Cart', windowDays: 365, category: 'Extended (365d)' },
  JOB_APPLICATION: { label: 'Job Application', windowDays: 365, category: 'Extended (365d)' },
};

export const STAGE_METADATA = {
  COLD: {
    label: 'Cold / Awareness',
    subtitle: 'Reaching target accounts with brand & category ads',
    segmentUrn: 'urn:li:dmpSegment:4019281',
  },
  ENGAGED: {
    label: 'Engaged / Evaluation',
    subtitle: 'Moved automatically once buying committee engages',
    segmentUrn: 'urn:li:dmpSegment:4019282',
  },
  IN_PIPELINE: {
    label: 'In-Pipeline / Active Deals',
    subtitle: 'Open sales opportunities & Lead Gen Form submissions',
    segmentUrn: 'urn:li:dmpSegment:4019283',
  },
  SUPPRESSED: {
    label: 'Suppressed / Closed',
    subtitle: 'Automatically excluded from ads (Won or Disqualified)',
    segmentUrn: 'urn:li:dmpSegment:4019289',
  },
} as const;
