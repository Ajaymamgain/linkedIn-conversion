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
import { DemandWaterfallFunnel } from '../shared/DemandWaterfallFunnel';
import { DemandFlowDiagram } from '../shared/DemandFlowDiagram';
import { BudgetScenarioComparison } from '../shared/BudgetScenarioComparison';
import { scrollToSection } from '../layout/Header';

function formatUsd(value: number): string {
  return `$${Math.round(value).toLocaleString()}`;
}

export function TabRoiAndFlow({
  part = 'all',
  embedded = false,
}: {
  part?: 'funnel' | 'flow' | 'budget' | 'all';
  embedded?: boolean;
} = {}) {
  const { state, dispatch, roiSavings } = useSimulation();
  const { roiInput, activeIndustryId, activeRoiPresetId } = state;

  const [chartView, setChartView] = useState<'savings' | 'attribution'>('savings');

  const showFunnel = part === 'all' || part === 'funnel';
  const showFlow = part === 'all' || part === 'flow';
  const showBudget = part === 'all' || part === 'budget';

  return (
    <div className="space-y-6">
      {showFunnel && (
        <>
          {!embedded && (
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
              <div className="max-w-2xl">
                <h1 className="text-2xl sm:text-[30px] font-bold tracking-tight text-slate-900">
                  LinkedIn ABM Funnel &amp; Attribution Flow
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  See how live CRM sync stops wasted ad spend and proves closed revenue across
                  long B2B sales cycles.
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
                Match estimate: {roiSavings.manualMatchRatePct}% &rarr;{' '}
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
                  +{roiSavings.projectedSqlLiftPct}% SQL lift, estimate
                </span>
              </div>
            </div>
          </section>

          {/* Centerpiece Interactive SVG Demand Waterfall Funnel with Live Controls */}
          <DemandWaterfallFunnel />
        </>
      )}

      {showFlow && (
        <div className="space-y-4">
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
                sync lifts credited revenue from{' '}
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

          <DemandFlowDiagram roiInput={roiInput} roiSavings={roiSavings} />
        </div>
      )}

      {showBudget && (
        <div className="space-y-6">
          {part === 'budget' && (
            <div className="max-w-2xl">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                12-Month Forecast &amp; Budget Scenarios
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-600">
                Compare manual weekly list uploads against live CRM sync, then test conservative
                vs. aggressive LinkedIn budgets.
              </p>
            </div>
          )}

          {/* Side-by-Side 12-Month Financial Chart + Manual vs Live Sync Scorecard */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-slate-900">
                  12-Month Financial Impact
                </h3>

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
                      formatter={(value, name) => [formatUsd(Number(value)), String(name)]}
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

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-slate-900">
                  Weekly Lists vs. Live Sync
                </h3>
                <div className="flex items-center gap-3 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => scrollToSection('flow')}
                    className="inline-flex items-center gap-1 text-[#0A66C2] hover:text-[#004182] whitespace-nowrap"
                  >
                    <span>Flow</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('timeline')}
                    className="inline-flex items-center gap-1 text-[#0A66C2] hover:text-[#004182] whitespace-nowrap"
                  >
                    <span>Timeline</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                      <th className="py-2.5 px-5">Metric</th>
                      <th className="py-2.5 px-3 text-right">Weekly</th>
                      <th className="py-2.5 px-5 text-right">Live Sync</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    <tr>
                      <td className="py-3 px-5 font-medium text-slate-800">
                        Spend wasted on closed deals
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-red-700 tabular-nums">
                        {formatUsd(roiSavings.monthlySuppressionWasteManual)}/mo
                      </td>
                      <td className="py-3 px-5 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                        {formatUsd(roiSavings.monthlySuppressionWasteApi)}/mo
                      </td>
                    </tr>

                    <tr>
                      <td className="py-3 px-5 font-medium text-slate-800">
                        Deals matched (Day {roiInput.salesCycleDays})
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                        {roiSavings.manualMatchRatePct}%
                      </td>
                      <td className="py-3 px-5 text-right font-mono font-semibold text-[#0A66C2] tabular-nums">
                        {roiSavings.apiMatchRatePct}%
                      </td>
                    </tr>

                    <tr>
                      <td className="py-3 px-5 font-medium text-slate-800">
                        Credited revenue / mo
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                        {formatUsd(roiSavings.manualVisibleRevenueMonthly)}
                      </td>
                      <td className="py-3 px-5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatUsd(roiSavings.apiVisibleRevenueMonthly)}
                      </td>
                    </tr>

                    <tr>
                      <td className="py-3 px-5 font-medium text-slate-800">
                        Added annual pipeline
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-500 tabular-nums">
                        $0
                      </td>
                      <td className="py-3 px-5 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                        +{formatUsd(roiSavings.additionalAnnualPipeline)}
                      </td>
                    </tr>

                    <tr>
                      <td className="py-3 px-5 font-medium text-slate-800">
                        Added closed-won / yr
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-500 tabular-nums">
                        $0
                      </td>
                      <td className="py-3 px-5 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                        +{formatUsd(roiSavings.additionalAnnualClosedRevenue)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Side-by-Side Conservative vs. Aggressive Budget Allocation Planner */}
          <BudgetScenarioComparison />
        </div>
      )}
    </div>
  );
}
