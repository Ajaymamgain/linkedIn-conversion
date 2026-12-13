import { describe, expect, it } from 'vitest';
import { CAPI_PRESETS, INITIAL_TARGET_ACCOUNTS } from './mockData';
import { calculateStageMetrics, calculateWastedSpend } from './engine/abmEngine';
import { evaluateCapiSimulation } from './engine/capiEngine';
import { INDUSTRY_BENCHMARK_PRESETS, calculateRoiAndDemandFlow } from './engine/roiEngine';
import {
  buildStrategyRecommendations,
  explainAttribution,
  formatStrategySummary,
  operatingScenario,
  summarizeOutcomes,
} from './strategyBrief';
import type { StageMetrics } from './types';

const blockedExclusion: StageMetrics = {
  state: 'SUPPRESSED',
  label: 'Closed accounts',
  subtitle: 'Do not advertise',
  accountCount: 10,
  totalMembers: 220,
  estimatedMatchedMembers: 180,
  deliveryStatus: 'DELIVERY_BLOCKED',
  deficitToFloor: 120,
};

describe('operating scenario', () => {
  it('treats a late CRM upload as its own case, ahead of weekly lists', () => {
    expect(operatingScenario({ mode: 'MANUAL_AGENCY', uploadLagDays: 95 })).toBe('late');
    expect(operatingScenario({ mode: 'API_NATIVE', uploadLagDays: 95 })).toBe('late');
    expect(operatingScenario({ mode: 'MANUAL_AGENCY', uploadLagDays: 7 })).toBe('weekly');
    expect(operatingScenario({ mode: 'API_NATIVE', uploadLagDays: 1 })).toBe('live');
  });
});

describe('marketer recommendations', () => {
  it('tells the planner how many contacts an exclusion list still needs', () => {
    const notes = buildStrategyRecommendations(
      INDUSTRY_BENCHMARK_PRESETS[0].abmConfig,
      [blockedExclusion],
      { ...CAPI_PRESETS[0].input, uploadLagDays: 1, daysSinceTouchpoint: 10 },
      evaluateCapiSimulation({
        ...CAPI_PRESETS[0].input,
        uploadLagDays: 1,
        daysSinceTouchpoint: 10,
        postClickAttributionWindowDays: 30,
      }),
      {
        suppressedOrClosedCount: 10,
        pendingManualEvictionCount: 0,
        totalUniverseAccounts: 80,
        budgetPerAccountMonthly: 500,
        manualWeeklyWaste: 1000,
        manualMonthlyWaste: 4000,
        manualAnnualWaste: 48000,
        apiNativeWaste: 0,
        savingsMonthly: 4000,
        averageLagDays: 7,
      }
    );
    const exclusion = notes.find((note) => note.title.includes('exclusion list'));
    expect(exclusion?.detail).toContain('add 120 more contacts');
    expect(exclusion?.detail).toContain('300 people');
    expect(exclusion?.detail).toContain('planning estimate');
  });

  it('explains a CRM upload older than 90 days in plain language', () => {
    const late = evaluateCapiSimulation({
      ...CAPI_PRESETS[0].input,
      uploadLagDays: 95,
      daysSinceTouchpoint: 20,
    });
    const copy = explainAttribution(
      { ...CAPI_PRESETS[0].input, uploadLagDays: 95, daysSinceTouchpoint: 20 },
      late
    );
    expect(copy.detail).toContain('older than 90 days');
    expect(copy.detail).toContain('not accepted');
    expect(copy.detail).toContain('will not be credited');
    expect(copy.fix.toLowerCase()).toContain('within 90 days');
    expect(copy.detail).not.toMatch(/HTTP|\/rest\//);
  });

  it('uses the opening Enterprise SaaS exclusion deficit in the exported plan', () => {
    const industry = INDUSTRY_BENCHMARK_PRESETS[0];
    const metrics = calculateStageMetrics(INITIAL_TARGET_ACCOUNTS, industry.abmConfig);
    const waste = calculateWastedSpend(INITIAL_TARGET_ACCOUNTS, metrics, industry.abmConfig);
    const capiInput = {
      ...CAPI_PRESETS[0].input,
      daysSinceTouchpoint: industry.roiInput.salesCycleDays,
      uploadLagDays: industry.roiInput.crmSyncLagDays,
    };
    const capi = evaluateCapiSimulation(capiInput);
    const roi = calculateRoiAndDemandFlow(industry.roiInput, industry.abmConfig, metrics);
    const summary = formatStrategySummary({
      industryName: industry.name,
      config: industry.abmConfig,
      metrics,
      capiInput,
      capi,
      waste,
      roi,
    });
    const suppressed = metrics.find((stage) => stage.state === 'SUPPRESSED');
    expect(suppressed?.deliveryStatus).toBe('DELIVERY_BLOCKED');
    expect(summary).toContain(`add ${suppressed?.deficitToFloor.toLocaleString()} more contacts`);
    expect(summary).not.toMatch(/\/rest\/|HTTP 201|urn:li:/);
    const outcomes = summarizeOutcomes(industry.abmConfig, metrics, roi, waste);
    expect(outcomes.monthlySpend).toBe(industry.abmConfig.monthlyBudget);
    expect(outcomes.reachablePeople).toBeGreaterThan(0);
  });
});
