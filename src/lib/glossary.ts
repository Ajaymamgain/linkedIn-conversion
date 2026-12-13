export type GlossaryId =
  | 'strategy'
  | 'icp'
  | 'tal'
  | 'committee'
  | 'companyList'
  | 'contactList'
  | 'retargeting'
  | 'floor'
  | 'exclusion'
  | 'insightTag'
  | 'capi'
  | 'clickId'
  | 'window'
  | 'sync'
  | 'leadForm'
  | 'influenced'
  | 'sourced';

export interface GlossaryEntry {
  id: GlossaryId;
  label: string;
  definition: string;
  kind: 'rule' | 'definition';
}

export const GLOSSARY: Record<GlossaryId, GlossaryEntry> = {
  strategy: {
    id: 'strategy',
    label: 'Closed-loop ABM',
    kind: 'definition',
    definition:
      'Advertise to a named list of accounts on LinkedIn, then send CRM outcomes back so a closed deal can be credited inside a window you set. The ads, the list, and the CRM stay one motion.',
  },
  icp: {
    id: 'icp',
    label: 'ICP',
    kind: 'definition',
    definition:
      'Ideal customer profile. The kind of company that should buy. It is a planning choice. LinkedIn does not store an ICP object.',
  },
  tal: {
    id: 'tal',
    label: 'Target account list',
    kind: 'definition',
    definition:
      'The named companies you want to reach. LinkedIn matches the names to company Pages and builds a matched audience from the people who work there.',
  },
  committee: {
    id: 'committee',
    label: 'Buying committee',
    kind: 'definition',
    definition:
      'The people at one account who influence the purchase. This planner multiplies accounts by your average committee to estimate people. That average is yours, not a LinkedIn statistic.',
  },
  companyList: {
    id: 'companyList',
    label: 'Company list',
    kind: 'rule',
    definition:
      'A matched audience built from company names. LinkedIn will not serve it until 300 members match. That 300 is a LinkedIn rule.',
  },
  contactList: {
    id: 'contactList',
    label: 'Contact list',
    kind: 'rule',
    definition:
      'A matched audience built from people, usually hashed emails. The same 300-member minimum applies before it can run.',
  },
  retargeting: {
    id: 'retargeting',
    label: 'Website retargeting',
    kind: 'rule',
    definition:
      'People the Insight Tag saw on your site. The audience still needs 300 matched members before LinkedIn will deliver.',
  },
  floor: {
    id: 'floor',
    label: '300-member minimum',
    kind: 'rule',
    definition:
      'LinkedIn pauses a matched audience below 300 members, including an exclusion list. The people counts in this tool are a 70% planning estimate. The 300 is the rule.',
  },
  exclusion: {
    id: 'exclusion',
    label: 'Exclusion list',
    kind: 'rule',
    definition:
      'A suppression audience for customers, open opportunities, or disqualified accounts. If it is under 300 matched members, LinkedIn pauses it and those accounts stay reachable.',
  },
  insightTag: {
    id: 'insightTag',
    label: 'Insight Tag',
    kind: 'definition',
    definition:
      'LinkedIn’s site tag. It records visits and can place a click ID in the browser so a later CRM event can be tied to the ad.',
  },
  capi: {
    id: 'capi',
    label: 'Conversions API',
    kind: 'definition',
    definition:
      'The path that sends a CRM event, such as a lead or a purchase, back to LinkedIn. LinkedIn uses it for matching and reporting. It is not a guarantee that every deal is credited.',
  },
  clickId: {
    id: 'clickId',
    label: 'Click ID',
    kind: 'rule',
    definition:
      'li_fat_id, the first-party click cookie. It lasts 30 days in the browser. A CRM can store it and send it later for up to 365 days. That cache is separate from the credit window.',
  },
  window: {
    id: 'window',
    label: 'Credit window',
    kind: 'rule',
    definition:
      'The click window on the conversion rule. Campaign Manager starts at 90 days after a click and 90 after a view. An API rule starts at 30 and 7 unless you set it. This planner starts at 30. A qualified lead or a purchase can use 180 or 365. After the window, LinkedIn can accept the upload and still not credit the deal. Those lengths are LinkedIn rules.',
  },
  sync: {
    id: 'sync',
    label: 'CRM sync',
    kind: 'definition',
    definition:
      'A live sync updates who LinkedIn can reach when the CRM changes. A weekly file leaves the old list in market until the next upload. LinkedIn has no weekly-CSV product. The weekly file is the manual process this simulator models.',
  },
  leadForm: {
    id: 'leadForm',
    label: 'Lead Gen Form',
    kind: 'definition',
    definition:
      'The form a person fills in on LinkedIn. You receive the lead directly, which is a stronger match than a cookie that expired.',
  },
  influenced: {
    id: 'influenced',
    label: 'Influenced pipeline',
    kind: 'definition',
    definition:
      'Deals where someone at the account saw or clicked an ad and sales still worked the opportunity. It is wider than what a last-touch credit window counts. This simulator does not invent an influenced dollar total.',
  },
  sourced: {
    id: 'sourced',
    label: 'Sourced pipeline',
    kind: 'definition',
    definition:
      'Pipeline you are willing to trace through the rates and the credit rules on this page: lead, MQL, SQL, opportunity, then closed-won only if the upload and the window allow it.',
  },
};

export const GLOSSARY_ORDER: GlossaryId[] = [
  'icp',
  'tal',
  'committee',
  'companyList',
  'contactList',
  'retargeting',
  'floor',
  'exclusion',
  'insightTag',
  'capi',
  'clickId',
  'window',
  'sync',
  'leadForm',
  'influenced',
  'sourced',
];
