# LinkedIn ABM & Closed-Loop Attribution Simulator — Developer Specification

This document matches the app that ships in this repository. It is a Vite + React single-page simulator. It is not a Next.js app, it is not deployed as a server, and it does not call LinkedIn.

## 1. What the app is

The default UI is a six-step plan for a marketing leader: accounts, audiences, sponsored posts, Lead Gen Forms, credit windows, and results. Endpoints, scopes, tiers, payloads, and the request log are hidden unless the URL includes `?dev=1`. That flag is not linked from the planner.

The engines underneath still model:

- matched-audience size against the 300-member floor, for inclusion and exclusion
- a conversion rule (`POST /rest/conversions`) with a legal post-click window
- the Conversions API body (`POST /rest/conversionEvents`) a server would send
- Lead Sync reads and webhook registration, without pretending `rw_ads` can read leads
- a creative that sponsors an existing post, and a read-only Ad Library lookup

`?dev=1` is where a practitioner can still read the resources, scopes, headers, and identifier types.

## 2. Stack

| Piece | What the repo uses |
| --- | --- |
| UI | React 19, TypeScript 7 |
| Bundler | Vite 8 (`vite.config.ts`). Dev server: port 3000, host `0.0.0.0` |
| Styling | Tailwind CSS 4 via `@tailwindcss/vite` |
| Charts | Recharts |
| Icons | lucide-react |
| Tests | Vitest, `src/lib/engine/engines.test.ts` |
| Package manager | Bun (`bun.lock`). `npm install` also resolves |

There is no Next.js App Router, no React Server Components, no Express server, no `dotenv` loader, and no Gemini client. `metadata.json` `majorCapabilities` is empty.

Run, lint, test, and build commands are in the root `README.md`.

## 3. Opening state

`INDUSTRY_BENCHMARK_PRESETS[0]` is Enterprise SaaS. `createInitialState` copies that preset:

- monthly spend and ABM budget: $45,000
- ACV: $110,000
- sales cycle: 145 days
- CRM sync lag: 1 day
- engagement threshold: 4
- average committee: 22
- tiers: 24 / 34 / 22 (80 accounts)
- mode: `API_NATIVE`
- click ID stored in the CRM, Lead Gen Form URN on, personal email off
- organic engagement threshold: 4.5%

`INITIAL_ABM_CONFIG` in `src/lib/mockData.ts` is an older $25,000 sketch. The UI does not open on it. Reset returns to Enterprise SaaS.

With the 70% simulator match assumption, the opening audiences are:

| Stage | Accounts | Matched members (estimate) | Delivery |
| --- | --- | --- | --- |
| Cold | 41 | 631 | ACTIVE |
| Engaged | 23 | 354 | ACTIVE |
| In-pipeline | 6 | 92 | DELIVERY_BLOCKED |
| Suppressed | 10 | 154 | DELIVERY_BLOCKED |

Exclusion audiences use the same 300-member floor. A suppressed segment at or above 300 matched members is `EXCLUDED`. Below 300 it is `DELIVERY_BLOCKED`, not a live exclusion.

## 4. LinkedIn rules the engines follow

Version header: `Linkedin-Version: 202611`. Protocol: `X-Restli-Protocol-Version: 2.0.0`. Authorization placeholder: `Bearer <ACCESS_TOKEN>`.

### Conversions API

- Stream events with `POST https://api.linkedin.com/rest/conversionEvents`.
- Conversion URN shape: `urn:lla:llaPartnerConversion:{id}`.
- `user.lead` is `urn:li:leadGenFormResponse:{id}`. It is not a `userIds` idType.
- `userIds` idTypes modeled in the payload: `SHA256_EMAIL`, `LINKEDIN_FIRST_PARTY_ADS_TRACKING_UUID`, `SHA256_PHONE` (202611+).
- Email: trim, lowercase, SHA-256 hex. Phone: E.164, drop the leading `+`, SHA-256 hex. The phone example is LinkedIn’s `(650) 555-1212` → `16505551212` → `e323ec626319ca94ee8bff2e4c87cf613be6ea19919ed1364124e16807ab3176`.
- The click-ID example is the documented sample `df5gf5-gh6t7-ph4j7h-fgf6n1`.
- HTTP 201 on success. The only hard rejection modeled is a `conversionHappenedAt` older than 90 days, HTTP 400. Exactly 90 days is accepted.
- Same `eventId` as the Insight Tag: HTTP 201, status `ACCEPTED_DEDUPLICATED`. Reporting keeps the Insight Tag row.
- Low match: HTTP 201, status `ACCEPTED_LOW_MATCH`. The percentage is a simulator estimate.
- Outside the rule’s post-click window: HTTP 201, status `ACCEPTED_OUTSIDE_WINDOW`. The day equal to the window is still inside it.

### Conversion rule

`POST /rest/conversions?autoAssociationType=ALL_CAMPAIGNS` with:

- `conversionMethod`: `CONVERSIONS_API`
- `attributionType`: `LAST_TOUCH_BY_CAMPAIGN`
- `postClickAttributionWindowSize`: 1, 7, 30, or 90. Also 180 and 365 only for `LEAD`, `QUALIFIED_LEAD`, `MARKETING_QUALIFIED_LEAD`, `SALES_QUALIFIED_LEAD`, `PURCHASE`, `ADD_TO_CART`, `SUBMIT_APPLICATION`. `MARKETING_QUALIFIED_LEAD` and `SALES_QUALIFIED_LEAD` exist from version 202608.
- Campaign Manager default for most conversions: 90-day click and 90-day view ([Help a426359](https://www.linkedin.com/help/lms/answer/a426359)). The manual choices are 1, 7, 30, or 90. 180 and 365 are available only through the Conversions API or a CSV upload, and only for Submit Application, Purchase, Add to Cart, Qualified Lead, MQL, SQL, and Lead.
- API default when `POST /rest/conversions` omits the fields: `postClickAttributionWindowSize` 30 and `viewThroughAttributionWindowSize` 7 ([conversion tracking](https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/conversion-tracking)).
- This planner starts at the API click default of 30. It does not start at Campaign Manager’s 90.
- `viewThroughAttributionWindowSize`: 1, 7, 30, or 90, plus 180 and 365 for the same conversion types that allow those click windows. It is not derived from the click window. API default 7. Campaign Manager default 90.
- Event registration has used a 30-day click window and a 30-day view window since April 2025 (Help a426359). That exception is not applied to the other conversion types in this simulator.
- Headline Conversions adds click-through and view-through conversions and can include modeled conversions ([Help a422513](https://www.linkedin.com/help/lms/answer/a422513), [Help a546228](https://www.linkedin.com/help/lms/answer/a546228)).
- Event types use the API enums. Key page view is `KEY_PAGE_VIEW`. Job apply is `APPLY_JOB`.

The window is applied in reporting. It is not an upload rejection.

### Audiences, leads, creatives, reporting

- Company lists: `GET /rest/dmpSegments?q=account&account={encoded sponsoredAccount URN}`.
- Add companies: `POST /rest/dmpSegments/{id}/companies` with `X-RestLi-Method: BATCH_CREATE` and `{ elements: [{ action: "ADD", companyName }] }`. Success is HTTP 201. There is no `/exclusions` or `/batchCsvUpload` subresource. CSV upload is a Campaign Manager UI path.
- Member company reporting: `GET /rest/adAnalytics?q=analytics&pivot=MEMBER_COMPANY&timeGranularity=ALL&dateRange=(start:(year,month,day),end:(...))&accounts=List({encoded URN})&fields=impressions,clicks,landingPageClicks,reactions,shares,costInLocalCurrency,pivotValues`.
- Lead Sync scope: `r_marketing_leadgen_automation`. `rw_ads` cannot read `leadFormResponses`.
- Webhook: `POST /rest/leadNotifications` with `{ webhook, owner: { sponsoredAccount }, leadType: "SPONSORED" }`.
- Pull: `GET /rest/leadFormResponses?q=owner&owner=(sponsoredAccount:{encoded})&leadType=(leadType:SPONSORED)&limitedToTestLeads=false`.
- Sponsor a post by creating a creative: `POST /rest/adAccounts/{adAccountId}/creatives` with `{ content: { reference }, campaign, intendedStatus }`. Read the post with `GET /rest/posts/{encodedPostUrn}`.
- Ad Library: `GET /rest/adLibrary?q=criteria` with one advertiser, a country list, a date range, `start`, and `count` (max 25). It is read-only. A counter-ad is a creative in the user’s own ad account.
- Development tier: edit up to 5 administered ad accounts, create 1 test ad account, all calls hit production. Writes above 5 accounts are refused and do not change simulator state.
- HTTP 429 resets at midnight UTC. `X-RestLi-Error-Response` is the error-body header, not a quota countdown.

## 5. Simulator estimates

These are labeled in the UI and must stay labeled:

- 70% match rate used to size audiences
- identifier weights and the low-match threshold of 30
- health score (click/lead coverage, contact coverage, freshness, dedup)
- wasted-spend dollars from the weekly-lag formula

`calculateWastedSpend` uses `(closed or disqualified accounts) × (monthly budget / total accounts) × (7 / 30.5)` for the weekly figure. API-native suppression sets that waste to zero in the report. LinkedIn does not return this number.

## 6. Developer application 227472654

The API Access section is the source of truth for what this app may simulate. Tiers:

- Matched Audiences API, Default. `rw_dmp_segments`. Company and contact DMP segments, website retargeting (`adPageSets`, `RETARGETING` ad segments, `adSegmentSources`). 1,000 segments per account. 300 matched members to deliver. Batch size 5,000. Minute caps: 600 user calls, 300 company calls.
- Advertising API, Development. `r_ads`, `rw_ads`, `r_ads_reporting`. Unlimited reads. Edit 5 ad accounts. Create 1 test ad account. Production accounts are created in Campaign Manager. No sandbox.
- Community Management API, Standard. Organization posts at `/rest/posts`. Development's 500/100 daily caps and BATCH_GET ban do not apply. Member export into an audience is refused.
- Lead Sync API, Standard. `r_marketing_leadgen_automation`. `leadNotifications` and `leadFormResponses`. A call that sends only `rw_ads` is 403.
- Conversions API, Standard. `rw_conversions`. Full rule and event surface. A timestamp older than 90 days is HTTP 400. That is ingestion, not a missing tier.
- Ad Library API, Default. Read-only `GET /rest/adLibrary?q=criteria`, one advertiser, count at most 25. Research use. The numeric rate limit is unpublished. POST is refused.

Matched Audiences writes are not gated by the Advertising edit cap. Creative and ad-account writes are.

## 7. UI map

| Section | Component | Behavior |
| --- | --- | --- |
| API Access | `ApiAccessPanel` | The six products, tiers, and a dry-run request plus response for each strategy step |
| ROI & Flow | `TabRoiAndFlow` | Industry benchmarks, manual vs API-native comparison |
| Funnel & Spend | `Tab1AbmStateMachine` | Stage cards, 300-member bar, weekly list upload |
| Deal Attribution | `Tab2CapiAttribution` | Window selector, live JSON for the rule and the event, normalization, Log request |
| Content & Rivals | `Tab3OrganicAndCompetitor` | Thought Leader draft creative, Ad Library read plus own-account counter draft |
| API Trace | `Tab4ExecutionTrace` | Dry-run log, Clear log, Development-tier account slider |

`SimulationContext` is the only store. Actions that would write to LinkedIn append a trace and, when the dev-tier guard allows, update local state. Blocked writes leave accounts, posts, and ads unchanged.

## 8. Tests

`bun run test` covers:

- SHA-256 of the normalized example emails and LinkedIn’s published phone digest
- 90 vs 91 day upload lag
- a day-210 `PURCHASE` on a 30-day rule vs a 365-day rule
- `KEY_PAGE_VIEW` and `APPLY_JOB` clamped to 90 days
- lead on `user.lead`, phone as `SHA256_PHONE`
- dedup and low match as HTTP 201
- under-300 exclusion as `DELIVERY_BLOCKED`, and a large enough exclusion as `EXCLUDED`
- Development tier allows 5 write accounts and blocks 6
- the manual plan staying on the API click default of 30 days, with view-through at 7, while the closed-loop plan uses a 365-day click window

## 9. Out of scope

Do not add live OAuth, access tokens, Google Data Manager, Customer Match, or a model API. Do not describe a sandbox. When LinkedIn changes a versioned contract, update `LINKEDIN_CONSTANTS.API_VERSIONING_HEADER`, the engines, this file, and the README sources together.
