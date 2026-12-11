import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Scale,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSimulation } from '../../context/SimulationContext';
import {
  COMPARISON_PRESETS,
  INDUSTRY_BENCHMARK_PRESETS,
  INITIAL_AGGRESSIVE_PLAN,
  INITIAL_CONSERVATIVE_PLAN,
  compareBudgetScenarios,
  type BudgetScenarioPlan,
  type EvaluatedBudgetPlan,
} from '../../lib/engine/roiEngine';

function formatUsd(value: number): string {
  const abs = Math.abs(Math.round(value));
  const prefix = value < 0 ? '-' : '';
  return `${prefix}$${abs.toLocaleString()}`;
}

function formatSignedUsd(value: number): string {
  const rounded = Math.round(value);
  if (rounded > 0) return `+$${rounded.toLocaleString()}`;
  if (rounded < 0) return `-$${Math.abs(rounded).toLocaleString()}`;
  return '$0';
}

interface PlanColumnProps {
  planKey: 'conservative' | 'aggressive';
  kicker: string;
  evaluated: EvaluatedBudgetPlan;
  onChange: (patch: Partial<BudgetScenarioPlan>) => void;
  onApply: () => void;
  applied: boolean;
}

function PlanColumn({
  planKey,
  kicker,
  evaluated,
  onChange,
  onApply,
  applied,
}: PlanColumnProps) {
  const { plan } = evaluated;
  const isAggressive = planKey === 'aggressive';

  return (
    <div
      className={`rounded-xl border p-5 flex flex-col justify-between space-y-5 ${
        isAggressive
          ? 'bg-[#0A66C2]/[0.025] border-[#0A66C2]/35'
          : 'bg-white border-slate-200'
      }`}
    >
      <div className="space-y-5">
        {/* Column Header */}
        <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-slate-200/80">
          <div>
            <div className="text-xs font-medium text-slate-500">{kicker}</div>
            <h3 className="text-base font-semibold text-slate-900 mt-0.5">
              {plan.name}
            </h3>
          </div>
          <div className="text-right shrink-0">
            <div
              className={`font-mono text-lg font-bold tabular-nums ${
                isAggressive ? 'text-[#0A66C2]' : 'text-slate-900'
              }`}
            >
              {formatUsd(plan.monthlyAdSpend)}
              <span className="text-xs font-normal text-slate-500">/mo</span>
            </div>
            <div className="font-mono text-[11px] text-slate-500 tabular-nums">
              {formatUsd(evaluated.annualAdSpend)}/yr
            </div>
          </div>
        </div>

        {/* Interactive Allocation Controls */}
        <div className="space-y-4">
          {/* Monthly Ad Budget */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor={`${planKey}-budget`}
                className="font-medium text-slate-700"
              >
                Monthly LinkedIn Budget
              </label>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatUsd(plan.monthlyAdSpend)}
              </span>
            </div>
            <input
              id={`${planKey}-budget`}
              type="range"
              min={5000}
              max={150000}
              step={2500}
              value={plan.monthlyAdSpend}
              onChange={(e) =>
                onChange({ monthlyAdSpend: Number(e.target.value) })
              }
              className="w-full sim-slider"
            />
            <div className="flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
              <span>$5k</span>
              <span>$75k</span>
              <span>$150k</span>
            </div>
          </div>

          {/* CPL + Conversion Efficiency */}
          <div className="grid grid-cols-3 gap-2.5">
            <label className="space-y-1 text-xs">
              <span className="block text-slate-600">CPL ($)</span>
              <input
                type="number"
                min={50}
                max={400}
                step={5}
                value={plan.blendedCpl}
                onChange={(e) =>
                  onChange({
                    blendedCpl: Math.max(50, Number(e.target.value) || 150),
                  })
                }
                className="w-full px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0A66C2]"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="block text-slate-600">Lead &rarr; SQL (%)</span>
              <input
                type="number"
                min={5}
                max={60}
                step={1}
                value={plan.monthlyMqlToSqlRate}
                onChange={(e) =>
                  onChange({
                    monthlyMqlToSqlRate: Math.max(
                      5,
                      Math.min(60, Number(e.target.value) || 20)
                    ),
                  })
                }
                className="w-full px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0A66C2]"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="block text-slate-600">SQL &rarr; Won (%)</span>
              <input
                type="number"
                min={5}
                max={60}
                step={1}
                value={plan.sqlToClosedWonRate}
                onChange={(e) =>
                  onChange({
                    sqlToClosedWonRate: Math.max(
                      5,
                      Math.min(60, Number(e.target.value) || 20)
                    ),
                  })
                }
                className="w-full px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0A66C2]"
              />
            </label>
          </div>

          {/* Automation Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={plan.apiStreamingSuppression}
                onChange={(e) =>
                  onChange({
                    apiStreamingSuppression: e.target.checked,
                    crmSyncLagDays: e.target.checked ? 1 : 7,
                  })
                }
                className="h-4 w-4 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
              />
              <span>Instant Ad Exclusions</span>
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={plan.crmCachedClickId}
                onChange={(e) =>
                  onChange({ crmCachedClickId: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
              />
              <span>1-Year CRM Click ID</span>
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={plan.useLeadGenFormUrn}
                onChange={(e) =>
                  onChange({ useLeadGenFormUrn: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
              />
              <span>LinkedIn Lead Forms</span>
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={plan.includePersonalEmailHash}
                onChange={(e) =>
                  onChange({ includePersonalEmailHash: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
              />
              <span>Personal Email Match</span>
            </label>
          </div>
        </div>

        {/* Live Outcomes Grid */}
        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200/80">
          <div>
            <div className="text-[11px] text-slate-500">Credited Revenue / yr</div>
            <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {formatUsd(evaluated.annualCreditedRevenue)}
            </div>
          </div>

          <div>
            <div className="text-[11px] text-slate-500">Reported ROAS</div>
            <div
              className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${
                evaluated.effectiveRoas >= 3
                  ? 'text-emerald-700'
                  : 'text-slate-900'
              }`}
            >
              {evaluated.effectiveRoas.toFixed(2)}x
            </div>
          </div>

          <div>
            <div className="text-[11px] text-slate-500">Ad Spend Saved / yr</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-emerald-700 tabular-nums">
              {formatUsd(evaluated.annualAdSpendSaved)}
            </div>
          </div>

          <div>
            <div className="text-[11px] text-slate-500">Monthly Volume</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-slate-800 tabular-nums">
              {evaluated.monthlySqls} SQLs · {evaluated.monthlyWonDeals.toFixed(1)} Won
            </div>
          </div>
        </div>
      </div>

      {/* Apply Button */}
      <div className="pt-3 border-t border-slate-200/70 flex items-center justify-between gap-3">
        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
          Buyer Match Est. ~{evaluated.matchRatePct}%
        </span>

        <button
          type="button"
          onClick={onApply}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            applied
              ? 'bg-emerald-600 text-white'
              : isAggressive
                ? 'bg-[#0A66C2] hover:bg-[#004182] text-white'
                : 'bg-white border border-slate-300 hover:border-[#0A66C2] hover:text-[#0A66C2] text-slate-800'
          }`}
        >
          {applied ? (
            <>
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Loaded in Main Model</span>
            </>
          ) : (
            <>
              <span>Apply to Main Model</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export function BudgetScenarioComparison() {
  const { state, dispatch, stageMetrics } = useSimulation();
  const [activePresetId, setActivePresetId] = useState<string | null>(
    COMPARISON_PRESETS[0].id
  );
  const [conservativePlan, setConservativePlan] = useState<BudgetScenarioPlan>(
    INDUSTRY_BENCHMARK_PRESETS[0].conservativePlan ?? INITIAL_CONSERVATIVE_PLAN
  );
  const [aggressivePlan, setAggressivePlan] = useState<BudgetScenarioPlan>(
    INDUSTRY_BENCHMARK_PRESETS[0].aggressivePlan ?? INITIAL_AGGRESSIVE_PLAN
  );
  const [recentlyApplied, setRecentlyApplied] = useState<
    'conservative' | 'aggressive' | null
  >(null);

  useEffect(() => {
    if (!state.activeIndustryId) return;
    const benchmark = INDUSTRY_BENCHMARK_PRESETS.find(
      (b) => b.id === state.activeIndustryId
    );
    if (!benchmark) return;
    setActivePresetId(COMPARISON_PRESETS[0].id);
    setConservativePlan({ ...benchmark.conservativePlan });
    setAggressivePlan({ ...benchmark.aggressivePlan });
  }, [state.activeIndustryId]);

  const comparison = useMemo(
    () =>
      compareBudgetScenarios(
        conservativePlan,
        aggressivePlan,
        state.roiInput,
        state.abmConfig,
        stageMetrics
      ),
    [
      conservativePlan,
      aggressivePlan,
      state.roiInput,
      state.abmConfig,
      stageMetrics,
    ]
  );

  const handleSelectPreset = (presetId: string) => {
    const found = COMPARISON_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePresetId(found.id);
    setConservativePlan({ ...found.conservative });
    setAggressivePlan({ ...found.aggressive });
    setRecentlyApplied(null);
  };

  const handleApplyToMain = (
    which: 'conservative' | 'aggressive',
    plan: BudgetScenarioPlan
  ) => {
    dispatch({
      type: 'UPDATE_ROI_INPUT',
      patch: {
        monthlyAdSpend: plan.monthlyAdSpend,
        blendedCpl: plan.blendedCpl,
        monthlyMqlToSqlRate: plan.monthlyMqlToSqlRate,
        sqlToClosedWonRate: plan.sqlToClosedWonRate,
        crmSyncLagDays: plan.crmSyncLagDays,
        apiStreamingSuppression: plan.apiStreamingSuppression,
        crmCachedClickId: plan.crmCachedClickId,
        useLeadGenFormUrn: plan.useLeadGenFormUrn,
        includePersonalEmailHash: plan.includePersonalEmailHash,
      },
    });
    setRecentlyApplied(which);
    window.setTimeout(() => setRecentlyApplied(null), 2200);
  };

  return (
    <section
      aria-label="Side-by-side budget allocation comparison"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6"
    >
      {/* Header + Quick Presets */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A66C2]">
            <Scale className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Side-by-Side Budget Planner</span>
          </div>
          <h2 className="mt-1 text-lg sm:text-xl font-bold tracking-tight text-slate-900">
            Compare Conservative vs. Aggressive Budget Allocations
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
            Evaluate two LinkedIn investment plans side by side using your current{' '}
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {formatUsd(state.roiInput.avgDealAcv)}
            </span>{' '}
            average deal size and{' '}
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {state.roiInput.salesCycleDays}-day
            </span>{' '}
            sales cycle.
          </p>
        </div>

        {/* Comparison Presets */}
        <div
          role="group"
          aria-label="Budget comparison presets"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {COMPARISON_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activePresetId === preset.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Two Side-by-Side Plan Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <PlanColumn
          planKey="conservative"
          kicker="Scenario A · Baseline / Lean"
          evaluated={comparison.conservative}
          onChange={(patch) => {
            setActivePresetId(null);
            setConservativePlan((prev) => ({ ...prev, ...patch }));
          }}
          onApply={() => handleApplyToMain('conservative', conservativePlan)}
          applied={recentlyApplied === 'conservative'}
        />

        <PlanColumn
          planKey="aggressive"
          kicker="Scenario B · Growth / Scale-Up"
          evaluated={comparison.aggressive}
          onChange={(patch) => {
            setActivePresetId(null);
            setAggressivePlan((prev) => ({ ...prev, ...patch }));
          }}
          onApply={() => handleApplyToMain('aggressive', aggressivePlan)}
          applied={recentlyApplied === 'aggressive'}
        />
      </div>

      {/* Net Delta Summary Strip + Comparative Chart */}
      <div className="pt-5 border-t border-slate-200 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80">
            <div className="text-xs text-slate-500">Additional Annual Spend</div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {formatSignedUsd(comparison.deltaAnnualSpend)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              Scenario B vs. Scenario A
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80">
            <div className="text-xs text-slate-500">Additional Credited Revenue</div>
            <div
              className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                comparison.deltaAnnualCreditedRevenue >= 0
                  ? 'text-emerald-700'
                  : 'text-red-700'
              }`}
            >
              {formatSignedUsd(comparison.deltaAnnualCreditedRevenue)}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
              {comparison.deltaMonthlySqls >= 0 ? '+' : ''}
              {comparison.deltaMonthlySqls} qualified leads / mo
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80">
            <div className="text-xs text-slate-500">Additional Annual Savings</div>
            <div
              className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                comparison.deltaAnnualSpendSaved >= 0
                  ? 'text-[#0A66C2]'
                  : 'text-slate-700'
              }`}
            >
              {formatSignedUsd(comparison.deltaAnnualSpendSaved)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              Wasted spend avoided per year
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80">
            <div className="text-xs text-slate-500">ROAS Difference</div>
            <div
              className={`mt-1 inline-flex items-center gap-1.5 font-mono text-xl font-bold tabular-nums ${
                comparison.deltaRoas >= 0 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {comparison.deltaRoas >= 0 ? (
                <TrendingUp className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <TrendingDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {comparison.deltaRoas >= 0 ? '+' : ''}
                {comparison.deltaRoas.toFixed(2)}x
              </span>
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
              {comparison.deltaAnnualSpend > 0
                ? `${comparison.incrementalReturnRatio.toFixed(2)}x return on added spend`
                : 'Same or lower budget'}
            </div>
          </div>
        </div>

        {/* Plain-English Boardroom Takeaway */}
        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3">
          <strong className="text-slate-900">Executive Takeaway:</strong>{' '}
          {comparison.deltaAnnualSpend > 0 ? (
            <>
              Shifting from{' '}
              <span className="font-semibold text-slate-900">
                {conservativePlan.name}
              </span>{' '}
              to{' '}
              <span className="font-semibold text-slate-900">
                {aggressivePlan.name}
              </span>{' '}
              invests{' '}
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatUsd(comparison.deltaAnnualSpend)}
              </span>{' '}
              more per year to generate{' '}
              <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                {formatSignedUsd(comparison.deltaAnnualCreditedRevenue)}
              </span>{' '}
              in additional credited closed-won revenue (a{' '}
              <span className="font-mono font-semibold text-[#0A66C2] tabular-nums">
                {comparison.incrementalReturnRatio.toFixed(2)}x
              </span>{' '}
              incremental return on the added budget) and{' '}
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {comparison.deltaMonthlySqls >= 0 ? '+' : ''}
                {comparison.deltaMonthlySqls}
              </span>{' '}
              qualified leads every month.
            </>
          ) : (
            <>
              At the same or lower annual ad spend,{' '}
              <span className="font-semibold text-slate-900">
                {aggressivePlan.name}
              </span>{' '}
              delivers{' '}
              <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                {formatSignedUsd(comparison.deltaAnnualCreditedRevenue)}
              </span>{' '}
              in credited revenue variance and{' '}
              <span className="font-mono font-semibold text-[#0A66C2] tabular-nums">
                {formatSignedUsd(comparison.deltaAnnualSpendSaved)}
              </span>{' '}
              in additional annual waste savings purely through stronger CRM automation and buyer
              matching.
            </>
          )}
        </p>

        {/* Side-by-Side Annual Bar Chart */}
        <div className="h-60 pt-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={comparison.chartSeries}
              margin={{ top: 8, right: 16, left: 6, bottom: 0 }}
              barGap={6}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="metric"
                tick={{ fontSize: 11, fill: '#475569' }}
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
              <Legend
                wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
              />
              <Bar
                dataKey="conservative"
                name={conservativePlan.name}
                fill="#64748B"
                radius={[4, 4, 0, 0]}
                barSize={26}
              />
              <Bar
                dataKey="aggressive"
                name={aggressivePlan.name}
                fill="#0A66C2"
                radius={[4, 4, 0, 0]}
                barSize={26}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
