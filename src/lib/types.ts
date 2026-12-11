export type AccountState = 'COLD' | 'ENGAGED' | 'IN_PIPELINE' | 'SUPPRESSED';

export type AccountTier = 'TIER_1' | 'TIER_2' | 'TIER_3';

export type CrmStage = 'DISCOVERY' | 'EVALUATION' | 'PROPOSAL' | 'CLOSED_WON' | 'DISQUALIFIED';

export type ArchitectureMode = 'API_NATIVE' | 'MANUAL_AGENCY';

export type ActiveTab = 'roi' | 'abm' | 'capi' | 'organic';

export type ConversionType =
  | 'PAGE_VIEW'
  | 'DOWNLOAD'
  | 'SIGN_UP'
  | 'LEAD'
  | 'QUALIFIED_LEAD'
  | 'PURCHASE'
  | 'ADD_TO_CART'
  | 'JOB_APPLICATION';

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
}

export type CapiVerdict =
  | 'ATTRIBUTED'
  | 'REJECTED_90D_UPLOAD_LIMIT'
  | 'OUTSIDE_LOOKBACK_WINDOW'
  | 'DROPPED_LOW_MATCH'
  | 'DEDUPLICATED_BY_INSIGHT_TAG';

export interface LinkedInUserIdentifier {
  idType:
    | 'LINKEDIN_FIRST_PARTY_ADS_TRACKING_UUID'
    | 'LEAD_GEN_FORM_RESPONSE_URN'
    | 'SHA256_EMAIL'
    | 'ACXIOM_ID';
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
  };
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
  httpStatus: number;
  applicableLookbackDays: number;
  cookieExpired: boolean;
  liFatIdUsable: boolean;
  estimatedMatchProbability: number;
  signalHealthScore: number;
  healthFactors: SignalHealthFactor[];
  reasons: string[];
  remediationAdvice: string;
  generatedPayload: LinkedInCapiPayload;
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
  | 'AD_LIBRARY';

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
}
