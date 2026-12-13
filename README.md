# LinkedIn ABM plan

A browser-only planner for a marketing leader running LinkedIn account-based ads. A prospect enters their own company, deal size, cycle, budget, and account list, then plays the funnel. A scripted guide suggests the next move. Nothing on the page calls LinkedIn or an outside model.

Nothing on the page is sent to LinkedIn. There is no login and no access token.

Open the planner, adjust the accounts and the credit window, then use **Export plan** for a written summary you can share.

## Run it

Requirements: Node.js 22 or later, and [Bun](https://bun.sh) or npm.

```bash
bun install
bun run dev
```

Open `http://localhost:3000`.

| Script | What it does |
| --- | --- |
| `bun run dev` | Vite dev server on port 3000 |
| `bun run lint` | `tsc --noEmit` |
| `bun run test` | Vitest checks for the audience, conversion, ROI, and recommendation rules |
| `bun run build` | Production bundle in `dist/` |
| `bun run preview` | Serves the production bundle |

No `.env` file is required.

The published site is [https://ajaymamgain.github.io/linkedIn-conversion/](https://ajaymamgain.github.io/linkedIn-conversion/). `.github/workflows/pages.yml` rebuilds it when `main` changes. That build sets `GITHUB_PAGES=true`, which uses `base: /linkedIn-conversion/`.

## What a marketer sees

The plan opens on the **Enterprise SaaS** starting point: $45,000 a month, a $110,000 average deal, a 145-day sales cycle, a buying committee of 22, and 80 target accounts.

1. **Strategy.** What closed-loop LinkedIn ABM is, the problems it solves, and a glossary. Rules and planning definitions are labeled differently.
2. **Your company.** Pick an industry or type a company, deal size, sales cycle, monthly budget, target-account count, and buying-committee size. Two challenges score the result and end with a lesson: fix a weekly-file leak, or rescue a deal whose upload is older than 90 days. Copy a link, or print the summary.
3. **Spend → pipeline.** Monthly budget becomes impressions, engaged members, leads, pipeline, and credited revenue. CPM, CTR, and form rate are cited benchmarks. The 300-member pause, the 90-day cutoff, and the credit window are LinkedIn rules.
4. **Funnel.** Play, pause, step, and scrub a week-by-week flow of accounts. Lists under 300 people pause. Late uploads and short credit windows branch off. Inject a visit, a Lead Gen Form, a closed deal, or a rival ad.
5. **Audiences.** Company list, contact list, and website visitors. LinkedIn will not run or exclude a list until 300 people match. The people counts use a 70% planning estimate.
6. **Content.** Company posts worth sponsoring.
7. **Leads.** The same account actions, listed so a team can walk every name.
8. **Credit.** The click cookie lasts 30 days. Saving the click ID in the CRM can keep the match for a year. Campaign Manager starts a conversion at 90 days after a click and 90 after a view. This planner starts at the API default, 30 days after a click and 7 after a view, and you can choose a longer click window where LinkedIn allows it. An upload older than 90 days is not credited.
9. **Results.** Spend still hitting closed accounts, the return model, and competitor ads that have stayed in market.

Dollar figures, match rates, and audience sizes are labeled **planning estimates**. LinkedIn rules are labeled as rules.

## Developer view

Add `?dev=1` to the URL. That is not linked from the planner. It shows the request log, the product and tier notes for application `227472654`, and the conversion payload. **Technical JSON** on that view downloads the raw scenario. The marketer export stays a written summary.

The engines, tests, and the developer specification are the contract for the rules below. The longer write-up is [`public/assets/aistudio/LinkedIn_ABM___Closed-Loop_Attribution_Simulator___Developer_Specification_9bd05219.md`](public/assets/aistudio/LinkedIn_ABM___Closed-Loop_Attribution_Simulator___Developer_Specification_9bd05219.md).

Rules the engines still enforce:

- A list under 300 matched people, including an exclusion list, cannot run.
- A conversion older than 90 days is rejected. A count of exactly 90 is accepted.
- The click window is a setting. Allowed values are 1, 7, 30, and 90 days. Some milestones, including a qualified lead and a purchase, may also use 180 and 365. View-through uses the same sets: 1, 7, 30, or 90, and 180 or 365 for those same milestones. Campaign Manager defaults to 90 days after a click and 90 after a view. An unset API rule defaults to 30 and 7. This planner starts at 30.
- A duplicate of a website-tag event is kept and counted once. A weak identifier set is kept with a low-match planning estimate.
- Advertising edits above 5 ad accounts are refused in the developer view. Audience, lead, and conversion steps are not cut off by that cap.

## Sources

Checked against Microsoft Learn, Marketing API version **202611**:

- [Conversion tracking](https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/conversion-tracking)
- [Conversion windows in Campaign Manager](https://www.linkedin.com/help/lms/answer/a426359)
- [Conversions API](https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/conversions-api?view=li-lms-2026-11)
- [Conversions API schema](https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/conversions-api-schema?view=li-lms-2026-11)
- [Recent Marketing API changes](https://learn.microsoft.com/en-us/linkedin/marketing/integrations/recent-changes?view=li-lms-2026-11)
- [Lead Sync](https://learn.microsoft.com/en-us/linkedin/marketing/lead-sync/leadsync?view=li-lms-2026-11)
- [Matched Audiences companies](https://learn.microsoft.com/en-us/linkedin/marketing/matched-audiences/create-and-manage-segment-companies?view=li-lms-2026-04)
- [Ads reporting](https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/ads-reporting?view=li-lms-2026-11)
- [Increasing access](https://learn.microsoft.com/en-us/linkedin/marketing/increasing-access?view=li-lms-2026-11)
- [Ad Library API](https://www.linkedin.com/ad-library/api/)
