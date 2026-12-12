import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSimulation } from '../../context/SimulationContext';
import {
  INDUSTRY_BENCHMARK_PRESETS,
  ROI_PRESET_SCENARIOS,
} from '../../lib/engine/roiEngine';
import { DemandFlowDiagram } from '../shared/DemandFlowDiagram';
import { BudgetScenarioComparison } from '../shared/BudgetScenarioComparison';
import { scrollToSection } from '../layout/Header';

function formatUsd(value: number): string {
  return `$${Math.round(value).toLocaleString()}`;
}

export function TabRoiAndFlow({ embedded = false }: { embedded?: boolean } = {}) {
  const { state, dispatch, roiSavings } = useSimulation();
  const { roiInput, activeIndustryId, activeRoiPresetId } = state;

  const [chartView, setChartView] = useState<'savings' | 'attribution'>('savings');

  const isUploadLagRejected = roiInput.crmSyncLagDays > 90;

  return (
    <div className="space-y-6">
      {!embedded && (
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="max-w-2xl">
          <h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-slate-900">
            LinkedIn ABM ROI Simulator
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            See how live CRM sync stops wasted ad spend and proves closed revenue.
          </p>
        </div>

        <button
          type="button"
          onClick={() => dispatch({ type: 'RESET_ABM' })}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>
      )}

      {!embedded && (
      <section aria-label="Industry benchmark presets" className="space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <Building2 className="w-3.5 h-3.5 text-[#0A66C2]" aria-hidden="true" />
            <span>Industry Benchmark</span>
          </div>
          <span className="text-xs text-slate-500">
            Select a segment to load typical spend, ACV, and sales cycle.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {INDUSTRY_BENCHMARK_PRESETS.map((industry) => {
            const isSelected = activeIndustryId === industry.id;
            return (
              <button
                key={industry.id}
                type="button"
                onClick={() =>
                  dispatch({
                    type: 'SELECT_INDUSTRY_BENCHMARK',
                    industryId: industry.id,
                  })
                }
                aria-pressed={isSelected}
                className={`text-left p-3 rounded-xl border transition-colors ${
                  isSelected
                    ? 'bg-[#0A66C2]/5 border-[#0A66C2] text-slate-900'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                <div
                  className={`text-xs font-semibold truncate ${
                    isSelected ? 'text-[#0A66C2]' : 'text-slate-900'
                  }`}
                >
                  {industry.name}
                </div>
                <div className="mt-1 font-mono text-[11px] font-medium text-slate-600 tabular-nums truncate">
                  {industry.benchmarkLine}
                </div>
              </button>
            );
          })}
        </div>
      </section>
      )}

      <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 font-medium">Scenario:</span>
          {ROI_PRESET_SCENARIOS.map((preset) => {
            const isActive = activeRoiPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  dispatch({ type: 'SELECT_ROI_PRESET', presetId: preset.id })
                }
                className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#0A66C2] text-white border-[#0A66C2]'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
      </div>

      {/* Full-Width 4-Column Executive KPI Strip */}
      <section
        aria-label="Annual economic impact summary"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Annual Impact</div>
          <div className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold text-[#0A66C2] tabular-nums">
            {formatUsd(roiSavings.totalAnnualEconomicImpact)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Saved spend + added revenue</div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Ad Spend Saved / yr</div>
          <div className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold text-emerald-700 tabular-nums">
            {formatUsd(roiSavings.annualAdSpendSaved)}
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
            {formatUsd(roiSavings.monthlyTotalAdWasteSaved)}/mo recovered
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Newly Credited Revenue</div>
          <div className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {formatUsd(roiSavings.annualRecoveredAttribution)}
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
            Match: {roiSavings.manualMatchRatePct}% &rarr;{' '}
            <strong className="text-emerald-700">{roiSavings.apiMatchRatePct}%</strong>
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Reported ROAS</div>
          <div className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {roiSavings.apiEffectiveRoas.toFixed(2)}x
            <span className="ml-2 text-sm font-normal text-slate-400">
              vs {roiSavings.manualEffectiveRoas.toFixed(2)}x
            </span>
          </div>
          <div className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
            <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="font-mono tabular-nums">
              +{roiSavings.projectedSqlLiftPct}% SQL lift
            </span>
          </div>
        </div>
      </section>

      {/* Animated Closed-Loop Demand Flow Diagram */}
      <DemandFlowDiagram roiInput={roiInput} roiSavings={roiSavings} />

      {/* Two-Zone Controls (Left) + 12-Month Projection & Ledger (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Economic & Architecture Input Deck */}
        <section
          aria-label="ROI model inputs"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
        >
          <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
            Campaign Inputs
          </h2>

          {/* Monthly Ad Spend */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="roi-spend" className="font-medium text-slate-700">
                Monthly Ad Spend
              </label>
              <span className="font-mono font-semibold text-[#0A66C2] tabular-nums">
                {formatUsd(roiInput.monthlyAdSpend)}/mo
              </span>
            </div>
            <input
              id="roi-spend"
              type="range"
              min={5000}
              max={150000}
              step={2500}
              value={roiInput.monthlyAdSpend}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_ROI_INPUT',
                  patch: { monthlyAdSpend: Number(e.target.value) },
                })
              }
              className="w-full sim-slider"
            />
            <div className="flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
              <span>$5k</span>
              <span>$75k</span>
              <span>$150k</span>
            </div>
          </div>

          {/* Average Deal ACV */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="roi-acv" className="font-medium text-slate-700">
                Average Deal (ACV)
              </label>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatUsd(roiInput.avgDealAcv)}
              </span>
            </div>
            <input
              id="roi-acv"
              type="range"
              min={10000}
              max={250000}
              step={5000}
              value={roiInput.avgDealAcv}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_ROI_INPUT',
                  patch: { avgDealAcv: Number(e.target.value) },
                })
              }
              className="w-full sim-slider"
            />
            <div className="flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
              <span>$10k</span>
              <span>$125k</span>
              <span>$250k</span>
            </div>
          </div>

          {/* Sales Cycle Length */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="roi-cycle" className="font-medium text-slate-700">
                Sales Cycle
              </label>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {roiInput.salesCycleDays} days
              </span>
            </div>
            <input
              id="roi-cycle"
              type="range"
              min={15}
              max={380}
              step={5}
              value={roiInput.salesCycleDays}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_ROI_INPUT',
                  patch: { salesCycleDays: Number(e.target.value) },
                })
              }
              className="w-full sim-slider"
            />
            <div className="flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
              <span>15d</span>
              <span>30d cookie</span>
              <span>365d max</span>
            </div>
          </div>

          {/* Manual CRM Sync Lag */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="roi-lag" className="font-medium text-slate-700">
                CRM Sync Delay
              </label>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  isUploadLagRejected ? 'text-red-700' : 'text-slate-900'
                }`}
              >
                {roiInput.crmSyncLagDays} days
              </span>
            </div>
            <input
              id="roi-lag"
              type="range"
              min={0}
              max={120}
              step={1}
              value={roiInput.crmSyncLagDays}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_ROI_INPUT',
                  patch: { crmSyncLagDays: Number(e.target.value) },
                })
              }
              className="w-full sim-slider"
            />
            <div className="flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
              <span>Live (0d)</span>
              <span>7d weekly</span>
              <span className="text-red-600 font-medium">90d limit</span>
            </div>
          </div>

          {/* Funnel Rates Compact Grid */}
          <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100">
            <label className="space-y-1 text-xs">
              <span className="block text-slate-600">CPL ($)</span>
              <input
                type="number"
                min={30}
                max={600}
                step={5}
                value={roiInput.blendedCpl}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_ROI_INPUT',
                    patch: { blendedCpl: Math.max(30, Number(e.target.value) || 100) },
                  })
                }
                className="w-full px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-[#0A66C2] focus:bg-white"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="block text-slate-600">Lead &rarr; SQL (%)</span>
              <input
                type="number"
                min={5}
                max={60}
                step={1}
                value={roiInput.monthlyMqlToSqlRate}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_ROI_INPUT',
                    patch: {
                      monthlyMqlToSqlRate: Math.max(
                        5,
                        Math.min(60, Number(e.target.value) || 20)
                      ),
                    },
                  })
                }
                className="w-full px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-[#0A66C2] focus:bg-white"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="block text-slate-600">SQL &rarr; Won (%)</span>
              <input
                type="number"
                min={5}
                max={60}
                step={1}
                value={roiInput.sqlToClosedWonRate}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_ROI_INPUT',
                    patch: {
                      sqlToClosedWonRate: Math.max(
                        5,
                        Math.min(60, Number(e.target.value) || 20)
                      ),
                    },
                  })
                }
                className="w-full px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-[#0A66C2] focus:bg-white"
              />
            </label>
          </div>

          {/* Automation Levers */}
          <div className="space-y-2.5 pt-4 border-t border-slate-100">
            <div className="text-xs font-semibold text-slate-800">CRM Automations</div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={roiInput.apiStreamingSuppression}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_ROI_INPUT',
                      patch: { apiStreamingSuppression: e.target.checked },
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
                />
                <span>Auto-exclude closed deals</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={roiInput.crmCachedClickId}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_ROI_INPUT',
                      patch: { crmCachedClickId: e.target.checked },
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
                />
                <span>Save click ID (1 yr)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={roiInput.useLeadGenFormUrn}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_ROI_INPUT',
                      patch: { useLeadGenFormUrn: e.target.checked },
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
                />
                <span>LinkedIn Lead Forms</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={roiInput.includePersonalEmailHash}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_ROI_INPUT',
                      patch: { includePersonalEmailHash: e.target.checked },
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
                />
                <span>Personal email match</span>
              </label>
            </div>
          </div>
        </section>

        {/* Right: 12-Month Cumulative Chart + Manual vs API Ledger */}
        <section className="lg:col-span-7 space-y-6">
          {/* Manual Baseline Diagnostic Alert */}
          {roiSavings.manualAttributionBlockedReason && (
            <div
              role="alert"
              className="bg-amber-50/80 border border-amber-200 rounded-xl px-4 py-3 flex items-center gap-3 text-xs text-amber-950"
            >
              <AlertTriangle
                className="w-4 h-4 text-amber-600 shrink-0"
                aria-hidden="true"
              />
              <span>
                <strong>Tracking gap:</strong> {roiSavings.manualAttributionBlockedReason}. Live
                sync lifts visible revenue from{' '}
                <strong className="font-mono tabular-nums">
                  {formatUsd(roiSavings.manualVisibleRevenueMonthly)}
                </strong>{' '}
                to{' '}
                <strong className="font-mono tabular-nums">
                  {formatUsd(roiSavings.apiVisibleRevenueMonthly)}/mo
                </strong>
                .
              </span>
            </div>
          )}

          {/* 12-Month Cumulative Projection Chart */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900">
                12-Month Financial Impact
              </h2>

              <div
                role="group"
                aria-label="Projection chart metric"
                className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setChartView('savings')}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    chartView === 'savings'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Saved vs. Wasted
                </button>
                <button
                  type="button"
                  onClick={() => setChartView('attribution')}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    chartView === 'attribution'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Credited Revenue
                </button>
              </div>
            </div>

            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={roiSavings.monthlyProjection}
                  margin={{ top: 10, right: 16, left: 6, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="gradWaste" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#DC2626" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#DC2626" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id="gradSavings" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id="gradAttrib" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0A66C2" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#0A66C2" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) =>
                      v >= 1_000_000
                        ? `$${(v / 1_000_000).toFixed(1)}M`
                        : `$${Math.round(v / 1000)}k`
                    }
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value, name) => [
                      formatUsd(Number(value)),
                      String(name),
                    ]}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                      fontFamily: 'IBM Plex Mono',
                    }}
                  />
                  {chartView === 'savings' ? (
                    <>
                      <Area
                        type="monotone"
                        dataKey="manualCumulativeWaste"
                        name="Manual Process Cumulative Waste"
                        stroke="#DC2626"
                        strokeWidth={2}
                        fill="url(#gradWaste)"
                      />
                      <Area
                        type="monotone"
                        dataKey="apiCumulativeSavings"
                        name="Automated Sync Cumulative Savings"
                        stroke="#059669"
                        strokeWidth={2}
                        fill="url(#gradSavings)"
                      />
                    </>
                  ) : (
                    <Area
                      type="monotone"
                      dataKey="apiRecoveredAttribution"
                      name="Cumulative Newly Credited Revenue"
                      stroke="#0A66C2"
                      strokeWidth={2.25}
                      fill="url(#gradAttrib)"
                    />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Side-by-Side Executive Scorecard */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-slate-900">
                Manual Lists vs. Live CRM Sync
              </h2>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => scrollToSection('accounts')}
                  className="inline-flex items-center gap-1 text-[#0A66C2] hover:text-[#004182] whitespace-nowrap"
                >
                  <span>Funnel</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('attribution')}
                  className="inline-flex items-center gap-1 text-[#0A66C2] hover:text-[#004182] whitespace-nowrap"
                >
                  <span>Credit rules</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                    <th className="py-2.5 px-5">Metric</th>
                    <th className="py-2.5 px-4 text-right">Weekly Lists</th>
                    <th className="py-2.5 px-5 text-right">Live Sync</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  <tr>
                    <td className="py-2.5 px-5 font-medium text-slate-800">
                      Spend wasted on closed deals
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-red-700 tabular-nums">
                      {formatUsd(roiSavings.monthlySuppressionWasteManual)}/mo
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      {formatUsd(roiSavings.monthlySuppressionWasteApi)}/mo
                    </td>
                  </tr>

                  <tr>
                    <td className="py-2.5 px-5 font-medium text-slate-800">
                      Deals matched (Day {roiInput.salesCycleDays})
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-700 tabular-nums">
                      {roiSavings.manualMatchRatePct}%
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono font-semibold text-[#0A66C2] tabular-nums">
                      {roiSavings.apiMatchRatePct}%
                    </td>
                  </tr>

                  <tr>
                    <td className="py-2.5 px-5 font-medium text-slate-800">
                      Credited revenue / mo
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-700 tabular-nums">
                      {formatUsd(roiSavings.manualVisibleRevenueMonthly)}
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatUsd(roiSavings.apiVisibleRevenueMonthly)}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-2.5 px-5 font-medium text-slate-800">
                      Added annual pipeline
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-500 tabular-nums">
                      $0
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      +{formatUsd(roiSavings.additionalAnnualPipeline)}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-2.5 px-5 font-medium text-slate-800">
                      Added closed-won revenue / yr
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-500 tabular-nums">
                      $0
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      +{formatUsd(roiSavings.additionalAnnualClosedRevenue)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>

      {/* Side-by-Side Conservative vs. Aggressive Budget Allocation Planner */}
      <BudgetScenarioComparison />
    </div>
  );
}
