import { describe, expect, it } from 'vitest';
import { IMPRESSION_CAP_LOOP, IMPRESSION_CAP_NOTE } from './impressionCap';

describe('impression cap copy', () => {
  it('labels the share as an estimate and the platform limits as rules', () => {
    expect(IMPRESSION_CAP_NOTE).toMatch(/estimate/);
    expect(IMPRESSION_CAP_NOTE).toMatch(/LinkedIn rule/);
    expect(IMPRESSION_CAP_NOTE).toMatch(/Brand Awareness/);
    expect(IMPRESSION_CAP_NOTE).toMatch(/300 matched members/);
    expect(IMPRESSION_CAP_NOTE).toMatch(/48 hours/);
    expect(IMPRESSION_CAP_NOTE).toMatch(/24 hours/);
    expect(IMPRESSION_CAP_NOTE.toLowerCase()).not.toContain('automatically shift');
    expect(IMPRESSION_CAP_NOTE).not.toMatch(/\bAPI\b/);
  });

  it('keeps the developer loop to documented API facts', () => {
    expect(IMPRESSION_CAP_LOOP).toContain('r_ads_reporting');
    expect(IMPRESSION_CAP_LOOP).toContain('MEMBER_COMPANY');
    expect(IMPRESSION_CAP_LOOP).toContain('15,000');
    expect(IMPRESSION_CAP_LOOP).toContain('does not paginate');
    expect(IMPRESSION_CAP_LOOP).toContain('urn:li:organization:');
    expect(IMPRESSION_CAP_LOOP).toContain('costInLocalCurrency is returned as a string');
    expect(IMPRESSION_CAP_LOOP).toContain('COMPANY dmpSegment');
    expect(IMPRESSION_CAP_LOOP).toContain('not COMPANY_LIST_UPLOAD');
    expect(IMPRESSION_CAP_LOOP).toContain('rw_dmp_segments');
    expect(IMPRESSION_CAP_LOOP).toContain('organizationUrn');
    expect(IMPRESSION_CAP_LOOP).toContain('BATCH_CREATE');
    expect(IMPRESSION_CAP_LOOP).toContain('5,000');
    expect(IMPRESSION_CAP_LOOP).toContain('5 seconds');
    expect(IMPRESSION_CAP_LOOP).toContain('1,000 DMP segments');
    expect(IMPRESSION_CAP_LOOP).toContain('90 days');
    expect(IMPRESSION_CAP_LOOP).toContain('PARTIAL_UPDATE');
    expect(IMPRESSION_CAP_LOOP).toContain('audienceMatchingSegments');
    expect(IMPRESSION_CAP_LOOP).toContain('$set replaces the whole targetingCriteria');
    expect(IMPRESSION_CAP_LOOP).toContain('audienceExpansionEnabled false');
  });
});
