export type AccountState = 'COLD' | 'ENGAGED' | 'IN_PIPELINE' | 'SUPPRESSED';

export type AccountTier = 'TIER_1' | 'TIER_2' | 'TIER_3';

export type CrmStage = 'DISCOVERY' | 'EVALUATION' | 'PROPOSAL' | 'CLOSED_WON' | 'DISQUALIFIED';

export type ArchitectureMode = 'API_NATIVE' | 'MANUAL_AGENCY';

export type ActiveTab =
  | 'funnel'
  | 'timeline'
  | 'flow'
  | 'budget'
  | 'plan'
  | 'accounts'
  | 'audiences'
  | 'content'
  | 'leads'
  | 'attribution'
  | 'results'
  | 'access'
  | 'trace';

/** Conversion rule `type` values from the LinkedIn Conversions API schema. */
export type ConversionType =
  | 'KEY_PAGE_VIEW'
  | 'DOWNLOAD'
  | 'SIGN_UP'
  | 'APPLY_JOB'
  | 'LEAD'
  | 'QUALIFIED_LEAD'
  | 'MARKETING_QUALIFIED_LEAD'
  | 'SALES_QUALIFIED_LEAD'
  | 'PURCHASE'
  | 'ADD_TO_CART'
  | 'SUBMIT_APPLICATION';

export interface TargetAccount {
  id: string;
  name: string;
  domain: string;
  industry: string;
  tier: AccountTier;
  buyingCommitteeSize: number;
  engagements30d: number;
  state: AccountState;
  /** In Manual Agency mode, CRM/engagement changes queue here until the weekly CSV sync runs */
  pendingManualState?: AccountState;
  dealValue: number;
  crmStage: CrmStage;
  lastActivityTimestamp: number;
}

export interface AbmConfig {
  mode: ArchitectureMode;
  engagementThreshold: number;
  monthlyBudget: number;
  avgCommitteeSize: number;
  tierCounts: {
    TIER_1: number;
    TIER_2: number;
    TIER_3: number;
  };
}

export interface StageMetrics {
  state: AccountState;
  label: string;
  subtitle: string;
  accountCount: number;
  totalMembers: number;
  estimatedMatchedMembers: number;
  deliveryStatus: 'ACTIVE' | 'DELIVERY_BLOCKED' | 'EXCLUDED';
  deficitToFloor: number;
}

export interface WastedSpendReport {
  suppressedOrClosedCount: number;
  pendingManualEvictionCount: number;
  totalUniverseAccounts: number;
  budgetPerAccountMonthly: number;
  manualWeeklyWaste: number;
  manualMonthlyWaste: number;
  manualAnnualWaste: number;
  apiNativeWaste: number;
  savingsMonthly: number;
  averageLagDays: number;
}

export interface CapiSimulationInput {
  daysSinceTouchpoint: number;
  uploadLagDays: number;
  conversionType: ConversionType;
  hasLiFatId: boolean;
  crmCachedLiFatId: boolean;
  hasLeadUrn: boolean;
  hasWorkEmail: boolean;
  hasPersonalEmail: boolean;
  hasPhoneNumber: boolean;
  hasFirstLastName: boolean;
  insightTagFiredSameEventId: boolean;
  conversionValue: number;
  /** postClickAttributionWindowSize on the conversion rule, not on the event. */
  postClickAttributionWindowDays: number;
}

export type CapiIngestionStatus = 'ACCEPTED' | 'REJECTED_90D_UPLOAD_LIMIT';

/**
 * Reporting outcome after a successful ingestion.
 * Low match and dedup are not API rejections.
 */
export type CapiVerdict =
  | 'ATTRIBUTED'
  | 'ACCEPTED_OUTSIDE_WINDOW'
  | 'REJECTED_90D_UPLOAD_LIMIT'
  | 'ACCEPTED_LOW_MATCH'
  | 'ACCEPTED_DEDUPLICATED';

export interface LinkedInUserIdentifier {
  idType: 'LINKEDIN_FIRST_PARTY_ADS_TRACKING_UUID' | 'SHA256_EMAIL' | 'SHA256_PHONE';
  idValue: string;
}

export interface LinkedInUserInfo {
  firstName?: string;
  lastName?: string;
  companyName?: string;
  countryCode?: string;
}

export interface LinkedInCapiPayload {
  conversion: string;
  conversionHappenedAt: number;
  conversionValue: {
    currencyCode: string;
    amount: string;
  };
  eventId: string;
  user: {
    userIds: LinkedInUserIdentifier[];
    userInfo?: LinkedInUserInfo;
    /** Lead Gen Form response URN. Not a userIds idType. */
    lead?: string;
  };
}

export interface LinkedInConversionRule {
  name: string;
  account: string;
  conversionMethod: 'CONVERSIONS_API';
  postClickAttributionWindowSize: number;
  viewThroughAttributionWindowSize: number;
  attributionType: 'LAST_TOUCH_BY_CAMPAIGN';
  type: ConversionType;
}

export interface IdentifierNormalizationExample {
  label: string;
  raw: string;
  normalized: string;
  sha256: string;
  included: boolean;
}

export interface SignalHealthFactor {
  label: string;
  points: number;
  maxPoints: number;
  status: 'GOOD' | 'WARN' | 'CRITICAL';
  detail: string;
}

export interface CapiSimulationResult {
  status: CapiVerdict;
  ingestionStatus: CapiIngestionStatus;
  httpStatus: number;
  /** The post-click window configured on the conversion rule for this run. */
  applicableLookbackDays: number;
  maxPostClickWindowDays: number;
  cookieExpired: boolean;
  liFatIdUsable: boolean;
  /** Simulator estimate. LinkedIn does not publish this percentage. */
  estimatedMatchProbability: number;
  /** Simulator estimate. LinkedIn does not publish this score. */
  signalHealthScore: number;
  healthFactors: SignalHealthFactor[];
  reasons: string[];
  remediationAdvice: string;
  generatedPayload: LinkedInCapiPayload;
  conversionRule: LinkedInConversionRule;
  normalization: IdentifierNormalizationExample[];
}

export interface CapiPreset {
  id: string;
  shortLabel: string;
  title: string;
  description: string;
  input: CapiSimulationInput;
}

export interface OrganicPost {
  id: string;
  urn: string;
  author: string;
  authorRole: string;
  headline: string;
  excerpt: string;
  publishedAgo: string;
  format: 'Document Carousel' | 'Executive Text' | 'Native Video' | 'Product Walkthrough';
  impressions: number;
  reactions: number;
  comments: number;
  reposts: number;
  engagementRate: number;
  promoted: boolean;
  sponsoredCampaignUrn?: string;
}

export type CompetitorAdFormat =
  | 'Document Ad'
  | 'Video Ad'
  | 'Thought Leader Ad'
  | 'Single Image';

export interface CompetitorAd {
  id: string;
  adLibraryId: string;
  competitor: 'VectraOps' | 'DataForge AI' | 'CloudPulse';
  format: CompetitorAdFormat;
  headline: string;
  messagingAngle: string;
  daysActive: number;
  targetFunnelStage: AccountState;
  estimatedSpendTier: 'High Sustained' | 'Active Scale' | 'Testing';
  counterPlayIdea: string;
  counterDeployed?: boolean;
}

export type ApiProduct =
  | 'ADVERTISING'
  | 'MATCHED_AUDIENCES'
  | 'LEAD_SYNC'
  | 'CAPI'
  | 'COMMUNITY'
  | 'AD_LIBRARY'
  | 'SIMULATOR';

export interface ApiTraceEvent {
  id: string;
  timestamp: string;
  apiProduct: ApiProduct;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  endpoint: string;
  dryRun: boolean;
  policyStatus: 'PASS' | 'BLOCKED';
  httpStatus: number;
  summary: string;
  headers: Record<string, string>;
  payload: Record<string, unknown>;
  /** Simulated LinkedIn response body. Dry runs never come from the network. */
  response?: Record<string, unknown>;
}
