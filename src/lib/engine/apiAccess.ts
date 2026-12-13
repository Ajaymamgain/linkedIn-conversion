import type { ApiProduct, CapiSimulationInput } from '../types';
import { evaluateCapiSimulation } from './capiEngine';
import {
  LINKEDIN_CONSTANTS,
  adLibrarySearchPath,
  companySegmentPath,
  creativesCollectionPath,
  leadFormResponsesPath,
  memberCompanyAnalyticsPath,
} from './constants';
import { evaluateDevTierWriteGuard } from './traceLogger';

/**
 * Products and tiers on developer application 227472654.
 * Descriptions follow Microsoft Learn and the Ad Library API program page.
 * Nothing here is a live credential.
 */
export const DEVELOPER_APP_ID = '227472654';

export const DMP_SEGMENT_CAP = 1000;
export const OPENING_DMP_SEGMENT_COUNT = 4;

export interface ProductAccessCard {
  id: string;
  product: string;
  tier: string;
  docsUrl: string;
  scopes: string[];
  unlocks: string[];
  limits: string[];
}

export const PRODUCT_ACCESS: ProductAccessCard[] = [
  {
    id: 'matched-audiences',
    product: 'Matched Audiences API',
    tier: 'Default',
    docsUrl:
      'https://learn.microsoft.com/en-us/linkedin/marketing/matched-audiences/getting-access-matched-audiences?view=li-lms-2026-11',
    scopes: ['rw_dmp_segments'],
    unlocks: [
      'DMP segments for company lists and contact lists',
      'Streaming adds on /dmpSegments/{id}/companies and /users',
      'Website retargeting via adPageSets, RETARGETING adSegments, and adSegmentSources',
      'Ad segment reads after LinkedIn matches the list',
    ],
    limits: [
      '1,000 DMP segments per sponsored account, any status. The next create returns 429 SEGMENT_LIMIT_EXCEEDED',
      'Campaigns need 300 matched members before they serve, including exclusions',
      'CSV list uploads stop at 300,000 rows. One API batch stops at 5,000',
      'Per member, per minute: 600 /users calls and 300 /companies calls, on top of the unpublished daily quota',
    ],
  },
  {
    id: 'advertising',
    product: 'Advertising API',
    tier: 'Development',
    docsUrl: 'https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads/ads-overview',
    scopes: ['r_ads', 'rw_ads', 'r_ads_reporting'],
    unlocks: [
      'Read every ad account you administer, including analytics',
      'Edit campaigns and creatives on up to 5 of those accounts',
      'Create 1 test ad account through the API',
      'Sponsor an existing post by creating a creative that references it',
    ],
    limits: [
      'A 6th ad account cannot be edited. LinkedIn does not publish a dedicated error code for that cap',
      'A second test ad account, and any production ad account, must be created in Campaign Manager',
      'There is no sandbox. Calls would hit production',
      'Reads stay available after the edit cap is reached',
    ],
  },
  {
    id: 'community',
    product: 'Community Management API',
    tier: 'Standard',
    docsUrl:
      'https://learn.microsoft.com/en-us/linkedin/marketing/integrations/community-management/organizations',
    scopes: ['r_organization_social', 'w_organization_social', 'rw_organization_admin'],
    unlocks: [
      'Read and publish organization posts at /rest/posts',
      'BATCH_GET and social-action webhooks, which Development tier disables',
      'No Development call cap of 500 app calls or 100 member calls per 24 hours',
    ],
    limits: [
      'Member data from this product cannot be exported into an audience, CRM, or ad target',
      'Company-page posts are not a substitute for a matched audience',
    ],
  },
  {
    id: 'lead-sync',
    product: 'Lead Sync API',
    tier: 'Standard',
    docsUrl: 'https://learn.microsoft.com/en-us/linkedin/marketing/integrations/lead-sync/leadsync',
    scopes: ['r_marketing_leadgen_automation', 'r_ads', 'r_events', 'r_organization_admin'],
    unlocks: [
      'GET /rest/leadFormResponses for sponsored and organic lead types',
      'POST /rest/leadNotifications to register an HTTPS webhook',
      'Lead URN urn:li:leadGenFormResponse:{id} for the Conversions API user.lead field',
    ],
    limits: [
      'rw_ads can manage forms and cannot read leadFormResponses',
      'Up to 1,500 lead notification subscriptions per owner and lead type',
      'New notifications go only to webhooks LinkedIn has validated',
    ],
  },
  {
    id: 'conversions',
    product: 'Conversions API',
    tier: 'Standard',
    docsUrl:
      'https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/conversions-api?view=li-lms-2026-11',
    scopes: ['rw_conversions', 'r_ads'],
    unlocks: [
      'Create conversion rules and stream events',
      'SHA256_EMAIL, li_fat_id, SHA256_PHONE (version 202611), and user.lead',
      'Post-click windows of 1, 7, 30, and 90 days, plus 180 and 365 on qualified types',
    ],
    limits: [
      'Standard is the vetted product. It does not add a second, smaller tier',
      'The only ingestion rejection is conversionHappenedAt older than 90 days (HTTP 400)',
      'The post-click window changes reporting. It does not reject the upload',
    ],
  },
  {
    id: 'ad-library',
    product: 'Ad Library API',
    tier: 'Default',
    docsUrl: 'https://www.linkedin.com/ad-library/api/',
    scopes: ['Member token. No extra OAuth scope is added for this product.'],
    unlocks: [
      'GET /rest/adLibrary?q=criteria for one advertiser, keyword, country, and date range',
      'Research and non-commercial transparency. Ads stay searchable for a year after the last impression',
      'EU and Brazil ads can include impression and targeting details',
    ],
    limits: [
      'Read only. The API cannot create or edit ads',
      'One advertiser per criteria search. count is at most 25',
      'A rate limit exists to prevent abuse. LinkedIn does not publish the number. HTTP 429 resets at midnight UTC',
      'Commercial activation of a competitor ad is outside this product. Draft the response in your own ad account with the Advertising API',
    ],
  },
];

export type AccessCallId =
  | 'company-list'
  | 'contact-list'
  | 'website-retargeting'
  | 'segment-cap'
  | 'sponsor-post'
  | 'create-test-account'
  | 'create-production-account'
  | 'read-post'
  | 'export-members'
  | 'pull-leads'
  | 'leads-with-rw-ads'
  | 'stream-conversion'
  | 'stale-conversion'
  | 'member-company-report'
  | 'ad-library-search'
  | 'ad-library-write';

export interface PlannedTrace {
  apiProduct: ApiProduct;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  endpoint: string;
  policyStatus: 'PASS' | 'BLOCKED';
  httpStatus: number;
  summary: string;
  payload: Record<string, unknown>;
  response: Record<string, unknown>;
  headers?: Record<string, string>;
}

export interface AccessPlan {
  traces: PlannedTrace[];
  testAdAccountsCreated?: number;
  dmpSegmentCount?: number;
}

export interface AccessCallMeta {
  id: AccessCallId;
  step: string;
  stepOrder: number;
  label: string;
  kind: 'allowed' | 'blocked';
}

export const ACCESS_CALLS: AccessCallMeta[] = [
  { id: 'company-list', step: '1. Build audiences', stepOrder: 1, label: 'Stream a company list', kind: 'allowed' },
  { id: 'contact-list', step: '1. Build audiences', stepOrder: 1, label: 'Stream a contact list', kind: 'allowed' },
  { id: 'website-retargeting', step: '1. Build audiences', stepOrder: 1, label: 'Create website retargeting', kind: 'allowed' },
  { id: 'segment-cap', step: '1. Build audiences', stepOrder: 1, label: 'Create segment 1,001', kind: 'blocked' },
  { id: 'read-post', step: '2. Launch and sponsor', stepOrder: 2, label: 'Read the organic post', kind: 'allowed' },
  { id: 'sponsor-post', step: '2. Launch and sponsor', stepOrder: 2, label: 'Sponsor it as a creative', kind: 'allowed' },
  { id: 'create-test-account', step: '2. Launch and sponsor', stepOrder: 2, label: 'Create a test ad account', kind: 'allowed' },
  { id: 'create-production-account', step: '2. Launch and sponsor', stepOrder: 2, label: 'Create a production ad account', kind: 'blocked' },
  { id: 'export-members', step: '2. Launch and sponsor', stepOrder: 2, label: 'Export members into an audience', kind: 'blocked' },
  { id: 'pull-leads', step: '3. Capture leads', stepOrder: 3, label: 'Register webhook and pull leads', kind: 'allowed' },
  { id: 'leads-with-rw-ads', step: '3. Capture leads', stepOrder: 3, label: 'Read leads with only rw_ads', kind: 'blocked' },
  { id: 'stream-conversion', step: '4. Send conversions', stepOrder: 4, label: 'Send the planned conversion', kind: 'allowed' },
  { id: 'stale-conversion', step: '4. Send conversions', stepOrder: 4, label: 'Upload a 95-day-old event', kind: 'blocked' },
  { id: 'member-company-report', step: '5. Report', stepOrder: 5, label: 'Member-company analytics', kind: 'allowed' },
  { id: 'ad-library-search', step: '6. Competitor research', stepOrder: 6, label: 'Search one advertiser', kind: 'allowed' },
  { id: 'ad-library-write', step: '6. Competitor research', stepOrder: 6, label: 'Write an ad into the Ad Library', kind: 'blocked' },
];

const ACCOUNT = LINKEDIN_CONSTANTS.EXAMPLE_AD_ACCOUNT_URN;
const POST_URN = 'urn:li:ugcPost:7294018274110';

function companyElements() {
  return { elements: [{ action: 'ADD', companyName: 'Acme Global Systems' }] };
}

export function planAccessCall(
  callId: AccessCallId,
  input: {
    activeWriteAccounts: number;
    testAdAccountsCreated: number;
    dmpSegmentCount: number;
    capiInput: CapiSimulationInput;
  }
): AccessPlan {
  switch (callId) {
    case 'company-list':
      return {
        dmpSegmentCount: input.dmpSegmentCount + 1,
        traces: [
          {
            apiProduct: 'MATCHED_AUDIENCES',
            method: 'POST',
            endpoint: '/rest/dmpSegments',
            policyStatus: 'PASS',
            httpStatus: 201,
            summary:
              'Matched Audiences Default can create a COMPANY segment. Scope rw_dmp_segments. Delivery still needs 300 matched members.',
            payload: {
              account: ACCOUNT,
              name: 'ABM company list',
              type: 'COMPANY',
              sourcePlatform: 'DMP_PARTNER_PLATFORM',
              destinations: [{ destination: 'LINKEDIN' }],
            },
            response: { status: 201, id: '4019301' },
          },
          {
            apiProduct: 'MATCHED_AUDIENCES',
            method: 'POST',
            endpoint: companySegmentPath('4019301'),
            policyStatus: 'PASS',
            httpStatus: 201,
            headers: { 'X-RestLi-Method': 'BATCH_CREATE' },
            summary:
              'Company rows stream with BATCH_CREATE. Up to 5,000 companies per batch and 300 calls per member per minute.',
            payload: companyElements(),
            response: { elements: [{ status: 201 }] },
          },
        ],
      };
    case 'contact-list':
      return {
        dmpSegmentCount: input.dmpSegmentCount + 1,
        traces: [
          {
            apiProduct: 'MATCHED_AUDIENCES',
            method: 'POST',
            endpoint: '/rest/dmpSegments',
            policyStatus: 'PASS',
            httpStatus: 201,
            summary: 'A USER segment is the contact-list container. Emails are lowercase, trimmed, then SHA-256.',
            payload: {
              account: ACCOUNT,
              name: 'ABM contact list',
              type: 'USER',
              sourcePlatform: 'DMP_PARTNER_PLATFORM',
              destinations: [{ destination: 'LINKEDIN' }],
            },
            response: { status: 201, id: '4019302' },
          },
          {
            apiProduct: 'MATCHED_AUDIENCES',
            method: 'POST',
            endpoint: '/rest/dmpSegments/4019302/users',
            policyStatus: 'PASS',
            httpStatus: 201,
            headers: { 'X-RestLi-Method': 'BATCH_CREATE' },
            summary: 'Contact batches allow 5,000 users. The per-member minute cap is 600 /users calls.',
            payload: {
              elements: [
                {
                  action: 'ADD',
                  userIds: [{ idType: 'SHA256_EMAIL', idValue: 'd1c13432a9c20004081c8faace213550ebc8f1e07fe8a15d07ebc1be43a76736' }],
                  firstName: 'Elena',
                  lastName: 'Rostova',
                  company: 'Acme Global Systems',
                  country: 'US',
                },
              ],
            },
            response: { elements: [{ status: 201 }] },
          },
        ],
      };
    case 'website-retargeting':
      return {
        traces: [
          {
            apiProduct: 'MATCHED_AUDIENCES',
            method: 'POST',
            endpoint: '/rest/adPageSets',
            policyStatus: 'PASS',
            httpStatus: 201,
            summary:
              'Website retargeting starts with a page set on the Insight Tag. It is not a hashed-email upload.',
            payload: { account: ACCOUNT, name: 'Pricing pages' },
            response: { status: 201, id: 'urn:li:adPageSet:9001' },
          },
          {
            apiProduct: 'MATCHED_AUDIENCES',
            method: 'POST',
            endpoint: '/rest/adSegments',
            policyStatus: 'PASS',
            httpStatus: 201,
            summary: 'The segment type is RETARGETING. Campaigns wait until it is READY and has 300 members.',
            payload: { account: ACCOUNT, name: 'Pricing visitors', type: 'RETARGETING' },
            response: { status: 201, id: 'urn:li:adSegment:9001' },
          },
          {
            apiProduct: 'MATCHED_AUDIENCES',
            method: 'PUT',
            endpoint:
              '/rest/adSegmentSources/source=urn%3Ali%3AadPageSet%3A9001&segment=urn%3Ali%3AadSegment%3A9001',
            policyStatus: 'PASS',
            httpStatus: 200,
            summary: 'adSegmentSources ties the page set to the segment for this ad account.',
            payload: {
              account: ACCOUNT,
              source: 'urn:li:adPageSet:9001',
              segment: 'urn:li:adSegment:9001',
            },
            response: { status: 200 },
          },
        ],
      };
    case 'segment-cap':
      return {
        traces: [
          {
            apiProduct: 'MATCHED_AUDIENCES',
            method: 'POST',
            endpoint: '/rest/dmpSegments',
            policyStatus: 'BLOCKED',
            httpStatus: 429,
            summary: `Once a sponsored account holds ${DMP_SEGMENT_CAP} DMP segments, the next create returns 429 SEGMENT_LIMIT_EXCEEDED. This plan currently has ${input.dmpSegmentCount} segments. Default tier does not raise the cap. Existing campaigns keep running.`,
            payload: {
              account: ACCOUNT,
              name: 'One segment too many',
              type: 'COMPANY',
              destinations: [{ destination: 'LINKEDIN' }],
            },
            response: {
              status: 429,
              code: 'SEGMENT_LIMIT_EXCEEDED',
              message: 'A sponsored account can have a maximum of 1,000 DMP segments.',
            },
          },
        ],
      };
    case 'read-post':
      return {
        traces: [
          {
            apiProduct: 'COMMUNITY',
            method: 'GET',
            endpoint: `/rest/posts/${encodeURIComponent(POST_URN)}`,
            policyStatus: 'PASS',
            httpStatus: 200,
            summary:
              'Community Management Standard can read organization posts. The Development caps of 500 app calls and 100 member calls per 24 hours do not apply.',
            payload: { post: POST_URN },
            response: {
              id: POST_URN,
              author: 'urn:li:organization:123456',
              commentary: 'Example organic post used only inside this simulator.',
            },
          },
        ],
      };
    case 'sponsor-post': {
      const guard = evaluateDevTierWriteGuard(input.activeWriteAccounts);
      if (!guard.allowed) {
        return {
          traces: [
            {
              apiProduct: 'ADVERTISING',
              method: 'POST',
              endpoint: creativesCollectionPath(),
              policyStatus: 'BLOCKED',
              httpStatus: 403,
              summary: `${guard.message} The creative was not created.`,
              payload: {
                content: { reference: POST_URN },
                campaign: 'urn:li:sponsoredCampaign:360035215',
                intendedStatus: 'DRAFT',
              },
              response: {
                status: 403,
                message: guard.message,
                note: 'LinkedIn does not publish a specific error code for this edit cap.',
              },
            },
          ],
        };
      }
      return {
        traces: [
          {
            apiProduct: 'ADVERTISING',
            method: 'POST',
            endpoint: creativesCollectionPath(),
            policyStatus: 'PASS',
            httpStatus: 201,
            summary: `Development tier can edit this ad account (${input.activeWriteAccounts}/${LINKEDIN_CONSTANTS.DEV_TIER_WRITE_ACCOUNT_LIMIT}). The creative references the post. It does not call a sponsorOrganicPost action.`,
            payload: {
              content: { reference: POST_URN },
              campaign: 'urn:li:sponsoredCampaign:360035215',
              intendedStatus: 'DRAFT',
            },
            response: { status: 201, 'x-restli-id': 'urn:li:sponsoredCreative:8841001' },
          },
        ],
      };
    }
    case 'create-test-account':
      if (input.testAdAccountsCreated >= LINKEDIN_CONSTANTS.DEV_TIER_TEST_ACCOUNT_CREATE_LIMIT) {
        return {
          traces: [
            {
              apiProduct: 'ADVERTISING',
              method: 'POST',
              endpoint: '/rest/adAccounts',
              policyStatus: 'BLOCKED',
              httpStatus: 403,
              summary:
                'Development tier can create 1 test ad account through the API. This plan already used that create. Further accounts are created in Campaign Manager.',
              payload: { name: 'Second test account', type: 'BUSINESS', test: true },
              response: {
                status: 403,
                message: 'Development tier test-ad-account create limit is 1.',
              },
            },
          ],
        };
      }
      return {
        testAdAccountsCreated: input.testAdAccountsCreated + 1,
        traces: [
          {
            apiProduct: 'ADVERTISING',
            method: 'POST',
            endpoint: '/rest/adAccounts',
            policyStatus: 'PASS',
            httpStatus: 201,
            summary:
              'Development tier allows this one test ad account. The call would hit production. It does not create a sandbox.',
            payload: { name: 'ABM API test account', type: 'BUSINESS', test: true },
            response: { status: 201, id: 'urn:li:sponsoredAccount:90000001', test: true },
          },
        ],
      };
    case 'create-production-account':
      return {
        traces: [
          {
            apiProduct: 'ADVERTISING',
            method: 'POST',
            endpoint: '/rest/adAccounts',
            policyStatus: 'BLOCKED',
            httpStatus: 403,
            summary:
              'Development tier cannot create a production ad account through the API. Create it in Campaign Manager. Standard tier is what removes this limit, and this app is not on Standard.',
            payload: { name: 'Production ABM account', type: 'BUSINESS', test: false },
            response: {
              status: 403,
              message: 'Create real ad accounts in Campaign Manager while the app is on Development tier.',
            },
          },
        ],
      };
    case 'export-members':
      return {
        traces: [
          {
            apiProduct: 'COMMUNITY',
            method: 'GET',
            endpoint: '/rest/socialActions?q=entity&entity=urn%3Ali%3AugcPost%3A7294018274110',
            policyStatus: 'BLOCKED',
            httpStatus: 403,
            summary:
              'Standard tier can read social actions for page management. It cannot feed those members into a DMP segment, CRM, or ad audience. Build the audience with Matched Audiences instead.',
            payload: { intendedUse: 'export reactors into a contact DMP segment' },
            response: {
              status: 403,
              message:
                'Community Management member data cannot be used for advertising, audience lists, or CRM enrichment.',
            },
          },
        ],
      };
    case 'pull-leads':
      return {
        traces: [
          {
            apiProduct: 'LEAD_SYNC',
            method: 'POST',
            endpoint: '/rest/leadNotifications',
            policyStatus: 'PASS',
            httpStatus: 201,
            summary:
              'Lead Sync Standard registers the webhook. Scope r_marketing_leadgen_automation. The webhook must be HTTPS and validated.',
            payload: {
              webhook: 'https://example.com/linkedin/leads',
              owner: { sponsoredAccount: ACCOUNT },
              leadType: 'SPONSORED',
            },
            response: { status: 201, id: 'urn:li:leadNotification:7001' },
          },
          {
            apiProduct: 'LEAD_SYNC',
            method: 'GET',
            endpoint: leadFormResponsesPath(),
            policyStatus: 'PASS',
            httpStatus: 200,
            summary: 'Pull sponsored responses for the same ad account. rw_ads is not sufficient for this read.',
            payload: { leadType: 'SPONSORED', owner: ACCOUNT },
            response: {
              elements: [
                {
                  id: 'urn:li:leadGenFormResponse:8f7356abcd9-8d5c-49ca-931b-513123abc9-4',
                  leadType: 'SPONSORED',
                },
              ],
            },
          },
        ],
      };
    case 'leads-with-rw-ads':
      return {
        traces: [
          {
            apiProduct: 'LEAD_SYNC',
            method: 'GET',
            endpoint: leadFormResponsesPath(),
            policyStatus: 'BLOCKED',
            httpStatus: 403,
            summary:
              'Advertising Development grants rw_ads, which can manage forms and cannot read leadFormResponses. Lead Sync Standard is what grants r_marketing_leadgen_automation. This call omits that scope, so it is refused.',
            payload: { scopeSent: 'rw_ads', scopeRequired: 'r_marketing_leadgen_automation' },
            response: {
              status: 403,
              message: 'Not enough permissions to access: leadFormResponses',
            },
          },
        ],
      };
    case 'stream-conversion': {
      const result = evaluateCapiSimulation(input.capiInput);
      const accepted = result.ingestionStatus === 'ACCEPTED';
      return {
        traces: [
          {
            apiProduct: 'CAPI',
            method: 'POST',
            endpoint: '/rest/conversions?autoAssociationType=ALL_CAMPAIGNS',
            policyStatus: 'PASS',
            httpStatus: 201,
            summary:
              'Conversions API Standard can create the rule. An unset API rule defaults to 30 days after a click and 7 after a view. Campaign Manager defaults to 90 and 90.',
            payload: result.conversionRule as unknown as Record<string, unknown>,
            response: { status: 201, id: LINKEDIN_CONSTANTS.EXAMPLE_CONVERSION_URN },
          },
          {
            apiProduct: 'CAPI',
            method: 'POST',
            endpoint: '/rest/conversionEvents',
            policyStatus: accepted ? 'PASS' : 'BLOCKED',
            httpStatus: result.httpStatus,
            summary: accepted
              ? `Event accepted (HTTP ${result.httpStatus}, ${result.status}). Match and health figures in the app are simulator estimates.`
              : (result.reasons[0] ?? result.remediationAdvice),
            payload: result.generatedPayload as unknown as Record<string, unknown>,
            response: accepted
              ? { status: 201 }
              : { status: result.httpStatus, message: result.reasons[0] ?? result.remediationAdvice },
          },
        ],
      };
    }
    case 'stale-conversion': {
      const stale = evaluateCapiSimulation({ ...input.capiInput, uploadLagDays: 95 });
      return {
        traces: [
          {
            apiProduct: 'CAPI',
            method: 'POST',
            endpoint: '/rest/conversionEvents',
            policyStatus: 'BLOCKED',
            httpStatus: 400,
            summary:
              'This is an ingestion rule, not a missing tier. Conversions API Standard accepts the same call when conversionHappenedAt is within 90 days.',
            payload: stale.generatedPayload as unknown as Record<string, unknown>,
            response: {
              status: 400,
              message: 'Conversion time should be within 90 days.',
              code: 'INVALID_CONVERSION_TIME_FIELD_VALUE',
            },
          },
        ],
      };
    }
    case 'member-company-report':
      return {
        traces: [
          {
            apiProduct: 'ADVERTISING',
            method: 'GET',
            endpoint: memberCompanyAnalyticsPath(),
            policyStatus: 'PASS',
            httpStatus: 200,
            summary: `Development tier does not cap reads. This report still succeeds when the edit list is above ${LINKEDIN_CONSTANTS.DEV_TIER_WRITE_ACCOUNT_LIMIT}. Demographic pivots need at least 3 events per company. Scope r_ads_reporting.`,
            payload: { q: 'analytics', pivot: 'MEMBER_COMPANY', accounts: [ACCOUNT] },
            response: {
              elements: [
                {
                  impressions: 1200,
                  clicks: 18,
                  landingPageClicks: 11,
                  pivotValues: ['urn:li:organization:2414183'],
                },
              ],
            },
          },
        ],
      };
    case 'ad-library-search':
      return {
        traces: [
          {
            apiProduct: 'AD_LIBRARY',
            method: 'GET',
            endpoint: adLibrarySearchPath('VectraOps'),
            policyStatus: 'PASS',
            httpStatus: 200,
            summary:
              'Ad Library Default is a research product. One advertiser per call, count at most 25. The numeric rate limit is not published.',
            payload: { q: 'criteria', advertiser: 'VectraOps', count: 25 },
            response: {
              paging: { start: 0, count: 25 },
              elements: [
                {
                  adUrl: 'https://www.linkedin.com/ad-library/detail/example',
                  details: { type: 'SPONSORED_STATUS_UPDATE', advertiser: { advertiserName: 'VectraOps' } },
                },
              ],
            },
          },
        ],
      };
    case 'ad-library-write':
      return {
        traces: [
          {
            apiProduct: 'AD_LIBRARY',
            method: 'POST',
            endpoint: '/rest/adLibrary',
            policyStatus: 'BLOCKED',
            httpStatus: 403,
            summary:
              'Ad Library Default cannot create ads. A counter-ad is a creative in your own ad account, using the Advertising API, after you read the library.',
            payload: { advertiser: 'VectraOps', intendedStatus: 'ACTIVE' },
            response: {
              status: 403,
              message: 'The Ad Library API is read-only and limited to approved research use.',
            },
          },
        ],
      };
    default:
      return { traces: [] };
  }
}
