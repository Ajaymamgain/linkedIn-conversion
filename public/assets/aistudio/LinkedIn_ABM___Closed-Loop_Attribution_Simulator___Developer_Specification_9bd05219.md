# **LinkedIn ABM & Closed-Loop Attribution Simulator — Developer Specification**

Engineering blueprint for building an educational, fully client-side interactive simulator demonstrating the complete B2B marketing data lifecycle across all 6 LinkedIn Marketing APIs.

# **1\. Overview & Goal**

## **Purpose & Vision**

The LinkedIn ABM & Closed-Loop Attribution Simulator is an interactive, browser-only web application designed to demonstrate the combined capabilities of LinkedIn's enterprise marketing APIs. Much like reference educational tools such as `googleconversion.vercel.app`, this simulator exposes the underlying identity resolution, lookback constraints, audience thresholds, and conversion pipelines without requiring production credentials or live ad spend.

The simulator covers all six primary LinkedIn Marketing API products:

* **Advertising API:** Campaign orchestration, targeting pivots, and programmatic ad management.  
* **Ad Analytics API:** Account-level engagement telemetry pivoted by `MEMBER_COMPANY`.  
* **Matched Audiences API (DMP):** Target account segments, streaming list updates, and exclusion lists.  
* **Lead Sync API:** Real-time webhook ingestion from native LinkedIn Lead Gen Forms.  
* **Conversions API (CAPI):** Server-side offline event upload with multi-key deterministic matching.  
* **Community Management & Ad Library APIs:** Organic-to-paid booster detection and competitor creative surveillance.

## **Scope for V1 (Zero-Backend Sandbox)**

To maximize accessibility and eliminate infrastructure friction, V1 operates entirely in the browser:

* **No Authentication Friction:** No OAuth token exchanges, callback redirect URLs, or LinkedIn Developer App approvals required.  
* **No Active Credentials:** Operates without live ad accounts, live pixels, or CRM database connections.  
* **Client-Side Deterministic Engine:** All business logic, lookback gates, hash computations, and tier qualification rules run in pure TypeScript inside the browser runtime.

## **Technical & Strategic Positioning**

The simulator visually juxtaposes the failure modes of manual B2B marketing operations against an automated, API-native architecture:

| Dimension | Manual Agency Operations | API-Native State Machine |
| :---- | :---- | :---- |
| **Audience Refresh** | Weekly batch CSV exports/uploads (5–7 day latency) | Instant segment mutation via streaming DMP endpoints |
| **Ad Spend Waste** | Continued spend on Closed-Won / Disqualified accounts | Immediate programmatic exclusion via Matched Audiences |
| **Audience Viability** | Unmonitored drops below the 300-member floor | Dynamic delivery guardrails that pause under-floor segments |
| **Attribution Match** | Browser cookie dependency (`li_fat_id` lost after 30 days) | First-party CRM caching with SHA-256 multi-key fallback |
| **Offline Lookback** | Fragmented manual spreadsheets violating upload limits | Deterministic validation against the 90-day upload cutoff |

# **2\. Tech Stack & Deployment Architecture**

* **Framework:** Next.js (App Router, React Server Components enabled where applicable, interactive tabs marked with `'use client'`).  
* **Language:** TypeScript 5.x strictly typed with zero `any` declarations in business logic.  
* **Styling:** Tailwind CSS with `@tailwindcss/forms` and Lucide React icons.  
* **State Management:** React Context \+ `useReducer` for unified simulation state, deterministic timeline replay, and execution tracing.  
* **Visualizations:** Recharts for telemetry distributions combined with lightweight inline SVG timelines for exact conversion marker rendering.  
* **Deployment:** Vercel edge/static output. Zero server-side API routes required for V1; all computation runs within client bundles.  
* **Core Design Invariant:** All attribution math, qualification policies, and quota validations are isolated inside pure functions under `/lib/engine/`. No React state or browser DOM dependencies exist within these modules, ensuring zero-refactor reusability when migrating to live API integration in Phase 2\.

# **3\. LinkedIn Platform Constants & Business Rules**

All policy constraints are codified as immutable constants in `/lib/engine/constants.ts`. The simulator strictly enforces these values:

| Parameter Key | Exact Platform Value | Engine Validation & Simulation Impact |
| :---- | :---- | :---- |
| `MATCHED_AUDIENCE_MIN_MEMBERS` | 300 members | Segments under 300 active matched members cannot deliver ads or function as active exclusions. Status switches to `DELIVERY_BLOCKED`. |
| `LI_FAT_ID_COOKIE_TTL_DAYS` | 30 days | Browser-stored first-party click identifier expires after 30 days. Cannot be retrieved on client side past Day 30\. |
| `LI_FAT_ID_SERVER_CACHE_TTL_DAYS` | 365 days | If captured within the 30-day window and stored server-side in a CRM/CDP, it remains valid for attribution matching for up to 1 year. |
| `CAPI_MAX_UPLOAD_CUTOFF_DAYS` | 90 days | Offline conversion payloads with `conversionHappenedAt` older than 90 days from the moment of API ingestion are hard-rejected. |
| `CAPI_STANDARD_LOOKBACK_DAYS` | 180 days | Default post-click attribution window for standard events (`PAGE_VIEW`, `DOWNLOAD`, `SIGN_UP`). |
| `CAPI_EXTENDED_LOOKBACK_DAYS` | 365 days | Extended attribution window automatically applied to high-intent conversions (`LEAD`, `QUALIFIED_LEAD`, `PURCHASE`, `ADD_TO_CART`, `JOB_APPLICATION`). |
| `DEV_TIER_WRITE_ACCOUNT_LIMIT` | 5 ad accounts | Advertising API Development Tier limits programmatic write mutations to 5 ad accounts (+ 1 test account). Enforces `DRY_RUN` mode. |
| `API_PROTOCOL_VERSION` | `2.0.0` | Injected as header `X-Restli-Protocol-Version: 2.0.0` across all simulated REST payloads. |
| `API_VERSIONING_HEADER` | `YYYYMM` (e.g., `202601`) | Injected as header `LinkedIn-Version: 202601` across all endpoints to represent version pinning. |

# **4\. Interactive App Modules (4-Tab Layout)**

## **Tab 1: ABM State Machine & Agency vs. API Comparison**

Demonstrates automated account progression across a 4-stage funnel powered by the LinkedIn Advertising API (analytics pivoted by `MEMBER_COMPANY`) and Matched Audiences API.

```
+--------------------------------------------------------------------------------------------------+
| MODE: [ (o) API-Native Real-Time State Machine ]  [ ( ) Manual Agency Workflow (Weekly CSV) ]    |
| Engagement Threshold: [ 3 Engagements ] | Budget: [ $25,000/mo ] | Avg Committee: [ 18 Members ]  |
+--------------------------------------------------------------------------------------------------+
|                                    FUNNEL STAGE MONITOR                                         |
|  [ COLD / AWARENESS ] -> [ ENGAGED / EVAL ] -> [ IN-PIPELINE / CONV ] -> [ SUPPRESSED / WON ]    |
|       42 Accounts             18 Accounts              5 Accounts             12 Accounts        |
|     (756 Members)            (324 Members)            (90 Members)          (216 Members)        |
|       Status: OK               Status: OK          [!] UNDER 300 FLOOR      Status: EXCLUDED     |
+--------------------------------------------------------------------------------------------------+
| [!] GUARDRAIL ALERT: Stage 3 (IN-PIPELINE) has 90 members (Threshold: 300). Ad serving halted.   |
| [!] WASTED SPEND DELTA: Agency lag wastes $2,840/wk on Closed-Won | API Native wastes $0.00      |
+--------------------------------------------------------------------------------------------------+
```

* **Interactive Controls:**  
  * **Architecture Mode Toggle:** Switches between "Manual Agency Workflow (Weekly CSVs)" and "API-Native State Machine (Real-Time)".  
  * **Threshold Sliders:** Minimum buying-committee engagements (1–10, default: 3\) to trigger promotion from `COLD` to `ENGAGED`.  
  * **Target Universe Inputs:** Account counts for Tier 1 (\$100k+), Tier 2 (\$50k+), and Tier 3 (\$20k+) with committee size multiplier (default: 18 members/account).  
  * **Interactive Account Action Cards:** Buttons per account to test mutations: `+1 Committee Engagement`, `Submit Lead Gen Form`, `Mark Closed-Won (CRM)`, and `Mark Disqualified (CRM)`.  
* **Visual Engine & Computations:**  
  * **4-Column Dynamic Flow:** Visualizes live account counts across `COLD`, `ENGAGED`, `IN_PIPELINE`, and `SUPPRESSED`.  
  * **300-Member Minimum Serving Floor Banner:** Continuously calculates:  
    \$\$\\text{Audience Size} \= \\text{Stage Accounts} \\times \\text{Avg Committee Size} \\times \\text{Estimated Match Rate (70%)}\$\$  
    If this product is under 300, the UI immediately surfaces an amber/red warning banner: `DELIVERY BLOCKED: Segment size under 300 matched members. LinkedIn ad delivery paused.`  
  * **Wasted Spend Calculator:** In manual mode, account closures continue serving ads for an average of 3.5 days (half the weekly CSV refresh cycle). The simulator displays:  
    \$\$\\text{Wasted Spend} \= (\\text{Closed/Disqualified Accounts}) \\times \\left(\\frac{\\text{Monthly Budget}}{\\text{Total Accounts}}\\right) \\times \\left(\\frac{7 \\text{ Days}}{30.5 \\text{ Days}}\\right)\$\$  
    In API-native mode, this spend waste drops to \$0.00 due to programmatic DMP audience eviction within seconds.

## **Tab 2: Closed-Loop CAPI & Attribution Window Simulator**

An interactive timeline and payload constructor mirroring the UX of `googleconversion.vercel.app`, engineered around LinkedIn's specific 30/90/180/365-day identity and conversion lookback limits.

* **One-Click B2B Preset Scenarios:**  
  * **Preset 1: "Day 45 — Fast SQL (Work Email \+ li\_fat\_id)":** Conversion occurs at Day 45 with cached click ID and business email. Result: Attributed, High Match.  
  * **Preset 2: "Day 110 — Enterprise Deal (Cookie Expired, Rescued by CRM ID)":** Browser cookie expired on Day 30, but `li_fat_id` or `leadUrn` was stored in the CRM on form submission. Result: Attributed via Extended 365-Day Lookback.  
  * **Preset 3: "Day 95 CRM Sync Delay — Rejected":** Deal closed on Day 10, but batch ETL sync occurred on Day 105 (95-day upload lag). Result: Hard rejection via 90-day CAPI cutoff.  
  * **Preset 4: "Day 210 Closed-Won — Valid":** High-value `PURCHASE` conversion event occurring on Day 210\. Result: Attributed under the 365-day Extended Lookback Window.  
  * **Preset 5: "Work Email Only — Low Match Warning":** Only SHA-256 work email provided (`user@acmeglobal.com`). Result: Processed, but match probability is low (\~25%) because the user's personal LinkedIn account uses personal email.  
* **Interactive Parameters:**  
  * Conversion Day Slider: Day 0 to Day 400 relative to original ad click / form submission.  
  * Upload Lag Slider: 0 to 120 days elapsed between conversion occurrence and CAPI upload.  
  * Conversion Type Selector: `PAGE_VIEW` / `DOWNLOAD` (Standard 180-day lookback) versus `QUALIFIED_LEAD` / `PURCHASE` (Extended 365-day lookback).  
  * Match Keys Attached: Checkboxes for `li_fat_id`, `leadUrn`, SHA-256 Work Email, SHA-256 Personal Email, Phone Number, and First/Last Name.  
  * Deduplication Test: Checkbox for "Insight Tag Fired Same eventId".  
* **Visual Outputs:**  
  * **Interactive Horizontal Timeline:** Visual markers showing Day 0 (Click), Day 30 (Cookie Expiry), Day 90 (Upload Window), Day 180 (Standard Window), and Day 365 (Extended Window). Displays user's selected point-in-time marker dynamically.  
  * **Status Verdict Badges:** `ATTRIBUTED`, `REJECTED_90D_UPLOAD_LIMIT`, `OUTSIDE_LOOKBACK_WINDOW`, `DROPPED_LOW_MATCH`, or `DEDUPLICATED_BY_INSIGHT_TAG`.  
  * **Signal Health Score (0–100):** Algorithmic rating derived from match-key density and identity persistence, accompanied by optimization recommendations.  
  * **Live Payload Inspector:** Live-formatted `POST /rest/conversionEvents` JSON body reflecting user selections.

## **Tab 3: Organic-to-Paid & Competitor Ad Radar**

Demonstrates the programmatic integration of the Community Management API and LinkedIn Ad Library API.

* **Left Panel: Organic-to-Paid Booster (Community Management API):**  
  * Displays 6 simulated organic posts from the company page with metrics: Impressions, Comments, Reactions, Reposts, and Engagement Rate.  
  * Adjustable Engagement Threshold Slider (default: 4.5%).  
  * Posts crossing the threshold display a "Promote to Thought Leader Ad" status and provide a simulated trigger button that generates a REST payload to sponsor the post via the Advertising API, logging the operation to Tab 4\.  
* **Right Panel: Competitor Ad Radar (LinkedIn Ad Library API):**  
  * Feeds mock competitive intelligence from 3 fictional rivals across formats: Document Ads, Video Ads, Thought Leader Ads, and Single Image.  
  * Calculates "Days Active" as an indicator of winning, sustained creative investment.  
  * Displays competitor messaging angles side-by-side with target account stage telemetry to inform defensive counter-campaigns.

## **Tab 4: Deterministic Policy & API Execution Trace**

A real-time developer observability log displaying all simulated API transactions.

* Displays timestamp, target API product badge, HTTP method, endpoint URI, simulation mode (`DRY_RUN`), status code, policy verdict (`PASS` or `BLOCKED`), and expandable JSON payload.  
* Action buttons: "Clear Execution Log" and "Export Scenario JSON" for audit downloads.

# **5\. Core TypeScript Data Models**

Defined in `/lib/types.ts`:

```
export type AccountState = 'COLD' | 'ENGAGED' | 'IN_PIPELINE' | 'SUPPRESSED';

export type AccountTier = 'TIER_1' | 'TIER_2' | 'TIER_3';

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
  tier: AccountTier;
  buyingCommitteeSize: number;
  engagements30d: number;
  state: AccountState;
  dealValue: number;
  crmStage: 'DISCOVERY' | 'EVALUATION' | 'PROPOSAL' | 'CLOSED_WON' | 'DISQUALIFIED';
  lastActivityTimestamp: number;
}

export interface CapiSimulationInput {
  daysSinceTouchpoint: number;
  uploadLagDays: number;
  conversionType: ConversionType;
  hasLiFatId: boolean;
  hasLeadUrn: boolean;
  hasWorkEmail: boolean;
  hasPersonalEmail: boolean;
  insightTagFiredSameEventId: boolean;
  conversionValue: number;
}

export type CapiVerdict = 
  | 'ATTRIBUTED'
  | 'REJECTED_90D_UPLOAD_LIMIT'
  | 'OUTSIDE_LOOKBACK_WINDOW'
  | 'DROPPED_LOW_MATCH'
  | 'DEDUPLICATED_BY_INSIGHT_TAG';

export interface CapiSimulationResult {
  status: CapiVerdict;
  estimatedMatchProbability: number;
  signalHealthScore: number;
  reasons: string[];
  remediationAdvice: string;
  generatedPayload: LinkedInCapiPayload;
}

export interface LinkedInUserIdentifier {
  idType: 'LINKEDIN_FIRST_PARTY_ADS_TRACKING_UUID' | 'LEAD_GEN_FORM_RESPONSE_URN' | 'SHA256_EMAIL';
  idValue: string;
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
  };
}

export interface ApiTraceEvent {
  id: string;
  timestamp: string;
  apiProduct: 'ADVERTISING' | 'MATCHED_AUDIENCES' | 'LEAD_SYNC' | 'CAPI' | 'COMMUNITY' | 'AD_LIBRARY';
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  endpoint: string;
  dryRun: boolean;
  policyStatus: 'PASS' | 'BLOCKED';
  httpStatus: number;
  summary: string;
  payload: Record<string, unknown>;
}
```

# **6\. Sample LinkedIn CAPI Payload Format**

Below is the verified schema for offline B2B conversions transmitted via `POST /rest/conversionEvents`.

## **Headers**

```
POST /rest/conversionEvents HTTP/1.1
Host: api.linkedin.com
Authorization: Bearer <ACCESS_TOKEN>
LinkedIn-Version: 202601
X-Restli-Protocol-Version: 2.0.0
Content-Type: application/json
```

## **Request Body**

```
{
  "conversion": "urn:lla:llaPartnerConversion:789456123",
  "conversionHappenedAt": 1740873600000,
  "conversionValue": {
    "currencyCode": "USD",
    "amount": "48000.00"
  },
  "eventId": "crm_opp_enterprise_alpha_741",
  "user": {
    "userIds": [
      {
        "idType": "LINKEDIN_FIRST_PARTY_ADS_TRACKING_UUID",
        "idValue": "d8e3c15b-99f2-44df-b4a1-0283cbe54f82"
      },
      {
        "idType": "LEAD_GEN_FORM_RESPONSE_URN",
        "idValue": "urn:li:fs_leadGenFormResponse:1009823746"
      },
      {
        "idType": "SHA256_EMAIL",
        "idValue": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ]
  }
}
```

# **7\. Recommended Folder Structure & 4-Day Build Plan**

```
linkedin-abm-simulator/
├── app/
│   ├── layout.tsx
│   ├── page.tsx
│   └── globals.css
├── components/
│   ├── layout/
│   │   ├── Header.tsx
│   │   └── TabNavigation.tsx
│   ├── tabs/
│   │   ├── Tab1AbmStateMachine.tsx
│   │   ├── Tab2CapiAttribution.tsx
│   │   ├── Tab3OrganicAndCompetitor.tsx
│   │   └── Tab4ExecutionTrace.tsx
│   └── shared/
│       ├── TimelineVisualizer.tsx
│       ├── JsonPayloadViewer.tsx
│       ├── SignalHealthScorecard.tsx
│       └── AudienceFloorBadge.tsx
├── lib/
│   ├── engine/
│   │   ├── constants.ts
│   │   ├── abmEngine.ts
│   │   ├── capiEngine.ts
│   │   └── traceLogger.ts
│   ├── mockData.ts
│   └── types.ts
```

## **4-Day Implementation Schedule**

* **Day 1: Project Setup, Data Structures & Pure Engines**  
  * Initialize Next.js project with Tailwind CSS, Lucide React, and TypeScript.  
  * Define all data structures in `/lib/types.ts` and platform constants in `/lib/engine/constants.ts`.  
  * Implement pure mathematical and policy functions: `/lib/engine/abmEngine.ts` and `/lib/engine/capiEngine.ts`.  
  * Establish trace logger context provider.  
* **Day 2: Tab 2 Implementation (Closed-Loop CAPI Simulator)**  
  * Build the multi-axis SVG/CSS timeline component displaying days 0, 30, 90, 180, and 365\.  
  * Implement scenario presets, interactive parameter sliders, and match-key toggles.  
  * Connect `capiEngine.ts` to output real-time verdicts, match probabilities, and health scores.  
  * Implement the formatted JSON payload inspector with syntax highlighting and clipboard copy.  
* **Day 3: Tab 1 Implementation (ABM State Machine & Agency Comparison)**  
  * Build 4-column stage layout (`COLD`, `ENGAGED`, `IN_PIPELINE`, `SUPPRESSED`).  
  * Implement dynamic audience floor evaluator (\$N \< 300\$ check).  
  * Build interactive account action cards to mutate stage states.  
  * Implement the agency lag vs. real-time API spend-waste delta card.  
* **Day 4: Tabs 3 & 4 Implementation, Polish & Deployment**  
  * Build Tab 3 with Community Management post threshold selector and Ad Library surveillance card.  
  * Build Tab 4 trace log drawer with real-time stream subscription and JSON scenario export.  
  * Conduct cross-browser testing and responsive layout audit.  
  * Deploy static client build to Vercel.

# **8\. Phase 2 Migration: Connecting Live LinkedIn APIs**

The simulator is architected so that transitioning from simulated mock engines to live LinkedIn API integration requires zero modifications to UI components or core policy logic. Live migration involves three primary steps:

* **OAuth 2.0 Flow & Token Lifecycle:** Implement authorization code exchange requesting scopes `r_ads`, `rw_ads`, `r_ads_reporting`, `r_organization_social`, and `rw_organization_admin`. Encrypt refresh tokens in PostgreSQL/Supabase using AES-256-GCM.  
* **Preserving DRY\_RUN Safety:** LinkedIn provides no public sandbox environment for Advertising or Conversions APIs. Development Tier access permits write operations to a maximum of 5 ad accounts. Retain the simulated `dryRun: boolean` toggle in API client wrappers to validate payloads prior to issuing external HTTP requests.  
* **Rate Limit Handling:** LinkedIn enforces account-level and application-level quotas resetting daily at midnight UTC. Client adapters must detect HTTP 429 status codes, read the `X-RestLi-Error-Response` headers, and execute exponential backoff with jitter to maintain continuous synchronization.

