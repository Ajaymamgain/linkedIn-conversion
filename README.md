# LinkedIn ABM & Closed-Loop Attribution Simulator

This is a browser-only planning tool for LinkedIn account-based marketing and closed-loop attribution. It helps a marketer size matched audiences, set a conversion rule, and see the Conversions API request that a real integration would send.

It does not call LinkedIn. It does not store credentials. Every API row in the trace is a dry run built from the public Marketing API through version `202611`.

Numbers the simulator invents — the 70% audience match assumption, identifier match weights, the health score, and wasted-spend dollars — are labeled **simulator estimates** in the UI. Platform rules, such as the 300-member floor, the 90-day upload cutoff, and conversion-rule windows, follow LinkedIn’s published behavior.

## Run it

Requirements: Node.js 22 or later, and [Bun](https://bun.sh) or npm.

```bash
bun install
bun run dev
```

Open `http://localhost:3000`.

The same scripts work with npm:

```bash
npm install
npm run dev
```

| Script | What it does |
| --- | --- |
| `bun run dev` | Vite dev server on port 3000 |
| `bun run lint` | `tsc --noEmit` |
| `bun run test` | Vitest checks for the audience, conversion, and ROI rules |
| `bun run build` | Production bundle in `dist/` |
| `bun run preview` | Serves the production bundle |

No `.env` file is required. `.env.example` only records that there are no secrets.

## What you can plan

The app opens on the **Enterprise SaaS** benchmark: $45,000 a month, $110,000 ACV, a 145-day cycle, a buying committee of 22, an engagement threshold of 4, and 80 target accounts (24 / 34 / 22).

1. **ROI & Flow.** Compare a manual weekly list with an API-native plan. The manual purchase stays on LinkedIn’s 30-day post-click default. The API-native purchase uses an explicit 365-day `PURCHASE` rule.
2. **Funnel & Spend.** Move accounts between Cold, Engaged, In-Pipeline, and Suppressed. Audiences under 300 matched members, including exclusion lists, show as delivery blocked.
3. **Deal Attribution.** Build `POST /rest/conversions` and `POST /rest/conversionEvents`. The inspector shows email and phone normalization, the SHA-256 digests, and `user.lead`.
4. **Content & Rivals.** Read an organic post, then create a draft creative in your own ad account. Ad Library search is read-only and one advertiser per call.
5. **API Trace.** Every simulated request, with Clear log. The Development-tier slider blocks writes once the plan would edit more than 5 ad accounts.

Download Summary writes the current scenario as JSON. It is not sent anywhere.

## Assumptions

- Audience size is `accounts × average committee size × 0.70`. The 70% is a planning assumption. Individual account committee sizes are not used in the aggregate.
- Match weights (click ID 96, lead 98, personal email 82, work email 25, phone 35, name 22) and the 0–100 health score are local heuristics. A result under 30 is shown as accepted with a low-match estimate. LinkedIn still returns HTTP 201.
- The only modeled ingestion rejection is `conversionHappenedAt` older than 90 days (HTTP 400). A day count of 90 is accepted.
- Deduplication with the Insight Tag is an accepted event that reporting collapses. It is not an HTTP error.
- The post-click window is a setting on the conversion rule. Allowed values are 1, 7, 30, and 90. Types `LEAD`, `QUALIFIED_LEAD`, `MARKETING_QUALIFIED_LEAD`, `SALES_QUALIFIED_LEAD`, `PURCHASE`, `ADD_TO_CART`, and `SUBMIT_APPLICATION` may also use 180 and 365. The default in this simulator is 30. View-through is 30 when post-click is at least 30, otherwise 7 or 1 so it does not exceed post-click.
- `KEY_PAGE_VIEW`, `DOWNLOAD`, `SIGN_UP`, and `APPLY_JOB` cannot use 180 or 365.
- The `li_fat_id` cookie lasts 30 days. If you store the ID, LinkedIn keeps the mapping for 365 days. That mapping is not the same thing as the conversion-rule window.
- Development tier can edit up to 5 ad accounts you administer and can create 1 test ad account. Reads are not capped the same way. There is no sandbox. The limit is an app access tier, not a query parameter.
- HTTP 429 means the daily application or member quota is exhausted and resets at midnight UTC. `X-RestLi-Error-Response` describes the Rest.li error body. LinkedIn does not publish a `Retry-After` for that quota, and this simulator does not invent a backoff timer.
- Example account `50819204`, conversion `urn:lla:llaPartnerConversion:789456123`, and the sample lead URN are documentation examples. They are not live objects.
- Email hashes are SHA-256 of the trimmed, lowercased examples. The phone hash is LinkedIn’s published digest of `(650) 555-1212` → `16505551212`.

## This app's LinkedIn products

The simulator is pinned to developer application `227472654` and the tiers on that app:

| Product | Tier | What the simulator allows |
| --- | --- | --- |
| Matched Audiences API | Default | Company lists, contact lists, and website retargeting. The 1,000-segment cap and the 300-member floor still apply. |
| Advertising API | Development | Unlimited reads. Edits on 5 ad accounts. One test ad account. Production ad accounts are created in Campaign Manager. |
| Community Management API | Standard | Posts and organization social actions, without the Development call caps. Member data cannot be exported into an audience. |
| Lead Sync API | Standard | `leadFormResponses` and `leadNotifications` with `r_marketing_leadgen_automation`. `rw_ads` alone cannot read leads. |
| Conversions API | Standard | Conversion rules and `conversionEvents`, including `SHA256_PHONE` on version `202611`. |
| Ad Library API | Default | Read-only research search, one advertiser per call. It cannot create ads. |

The API Access section shows a request and response for each step. Log this dry run writes the same pair into the API trace.

## Publishing

The site is a static Vite build. `.github/workflows/pages.yml` publishes `dist/` to GitHub Pages when `main` changes. The workflow sets `GITHUB_PAGES=true`, which builds with `base: /linkedIn-conversion/`.

The live URL, after the workflow succeeds, is:

`https://ajaymamgain.github.io/linkedIn-conversion/`

GitHub Pages is not enabled on the repository yet (`GET /repos/Ajaymamgain/linkedIn-conversion/pages` returns 404). After this pull request is merged, open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions** if the first workflow run says the Pages site does not exist. Then re-run **Deploy GitHub Pages**.

## What this is not

- Not a Campaign Manager client, an OAuth app, or a place to paste an access token.
- Not Google Data Manager, Customer Match, or any Google ads integration.
- Not a Gemini or other model-backed service. Those packages are not dependencies.

The longer contract for the engines and request shapes is in [`public/assets/aistudio/LinkedIn_ABM___Closed-Loop_Attribution_Simulator___Developer_Specification_9bd05219.md`](public/assets/aistudio/LinkedIn_ABM___Closed-Loop_Attribution_Simulator___Developer_Specification_9bd05219.md).

## Sources

Checked against Microsoft Learn, Marketing API version **202611** (December 2026):

- [Conversions API](https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/conversions-api?view=li-lms-2026-11)
- [Conversions API schema](https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/conversions-api-schema?view=li-lms-2026-11)
- [Recent Marketing API changes](https://learn.microsoft.com/en-us/linkedin/marketing/integrations/recent-changes?view=li-lms-2026-11)
- [Lead Sync](https://learn.microsoft.com/en-us/linkedin/marketing/lead-sync/leadsync?view=li-lms-2026-11)
- [DMP segment companies](https://learn.microsoft.com/en-us/linkedin/marketing/matched-audiences/create-and-manage-segment-companies?view=li-lms-2026-04)
- [Ads reporting](https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/ads-reporting?view=li-lms-2026-11)
- [Marketing API access tiers](https://learn.microsoft.com/en-us/linkedin/marketing/integrations/marketing-tiers?view=li-lms-2026-09)
- [Rate limits](https://learn.microsoft.com/en-us/linkedin/shared/api-guide/concepts/rate-limits)

Creatives are created with `POST /rest/adAccounts/{adAccountId}/creatives`. Organic posts are read with `GET /rest/posts/{postUrn}`. Ad Library search is `GET /rest/adLibrary?q=criteria` with one advertiser per call. Confirm those pages on Microsoft Learn for the version you ship against; the trace in this app follows that shape and does not perform the calls.
