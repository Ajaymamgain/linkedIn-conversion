import { useMemo } from 'react';
import { useSimulation } from '../../context/SimulationContext';
import { formatUsd } from '../../lib/strategyBrief';
import {
  BENCHMARK_NOTES,
  buildSpendChain,
  mistakeRows,
  pausedMemberShare,
  strategyLessons,
  type SpendKnobs,
} from '../../lib/spendChain';
import { LearnWhy } from '../shared/Term';

function formatCount(value: number): string {
  return Math.round(value).toLocaleString();
}

export function SpendPipeline() {
  const { state, dispatch, stageMetrics, wastedSpend } = useSimulation();
  const knobs = state.spendKnobs;
  const paused = pausedMemberShare(stageMetrics);
  const result = useMemo(
    () =>
      buildSpendChain({
        monthlyBudget: state.abmConfig.monthlyBudget,
        cpm: knobs.cpm,
        ctr: knobs.ctrPct / 100,
        leadFormRate: knobs.leadFormPct / 100,
        nonIcpShare: knobs.nonIcpPct / 100,
        pausedMemberShare: paused,
        leadToMqlRate: knobs.leadToMqlPct / 100,
        mqlToSqlRate: state.roiInput.monthlyMqlToSqlRate / 100,
        sqlToWonRate: state.roiInput.sqlToClosedWonRate / 100,
        acv: state.roiInput.avgDealAcv,
        salesCycleDays: state.roiInput.salesCycleDays,
        uploadLagDays: state.capiInput.uploadLagDays,
        postClickWindowDays: state.capiInput.postClickAttributionWindowDays,
        manualMonthlyWaste: wastedSpend.manualMonthlyWaste,
        liveSync: state.abmConfig.mode === 'API_NATIVE',
      }),
    [state, knobs, paused, wastedSpend.manualMonthlyWaste]
  );
  const lessons = strategyLessons(result);
  const mistakes = mistakeRows(result, paused);

  function setKnob(patch: Partial<SpendKnobs>) {
    dispatch({ type: 'UPDATE_SPEND_KNOBS', patch });
  }

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-5">
      <div className="max-w-3xl">
        <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-slate-500">Spend → pipeline</p>
        <h2 className="mt-1 text-2xl sm:text-[28px] font-semibold tracking-[-0.03em] text-slate-900">
          How this month of spend becomes pipeline
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          The chain uses your budget, your rates, and the lists in the funnel. CPM, CTR, and the form rate start at published B2B benchmarks and are estimates. The 300-member pause, the 90-day upload cutoff, and the credit window are LinkedIn rules. The named accounts in the funnel are a separate story: they show who is paused or uncredited, not this month’s whole pipeline.
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {result.steps.map((step, index) => (
          <article key={step.id} className="min-w-[200px] flex-1 rounded-xl border border-slate-200 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] uppercase tracking-wide text-slate-400">{index + 1}</span>
              <span className={`text-[10px] uppercase tracking-wide ${step.kind === 'rule' ? 'text-amber-700' : 'text-slate-400'}`}>
                {step.kind === 'rule' ? 'LinkedIn rule' : step.kind === 'estimate' ? 'Estimate' : 'Your input'}
              </span>
            </div>
            <h3 className="mt-1 text-xs font-semibold text-slate-900">{step.title}</h3>
            <div className="mt-1 text-lg font-semibold tabular-nums tracking-tight text-slate-900">
              {step.unit === 'usd' ? formatUsd(step.value) : formatCount(step.value)}
            </div>
            {step.id === 'pipeline' && (
              <p className="text-[11px] text-slate-500 tabular-nums">
                {formatCount(result.mqls)} MQL · {formatCount(result.sqls)} SQL · {formatCount(result.opportunities)} opportunities
              </p>
            )}
            {step.id === 'leads' && (
              <p className="text-[11px] text-slate-500">Implied CPL {formatUsd(result.impliedCpl)}</p>
            )}
            {step.id === 'credited' && (
              <p className="text-[11px] text-slate-500">Closed-won {formatUsd(result.closedWonDollars)} before the credit rules</p>
            )}
            {step.leakLabel && step.leakValue !== undefined && (
              <p className="mt-1 text-[11px] text-amber-800">
                Leak · {step.leakLabel} · {step.unit === 'usd' || step.id !== 'impressions' ? formatUsd(step.leakValue) : formatUsd(step.leakValue)}
              </p>
            )}
            <LearnWhy>
              <span className="block">{step.formula}</span>
              <span className="mt-1 block">{step.assumption}</span>
            </LearnWhy>
          </article>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Knob
          label="CPM"
          valueLabel={formatUsd(knobs.cpm)}
          min={20}
          max={150}
          step={1}
          value={knobs.cpm}
          onChange={(cpm) => setKnob({ cpm })}
          note={BENCHMARK_NOTES.cpm}
        />
        <Knob
          label="CTR"
          valueLabel={`${knobs.ctrPct}%`}
          min={0.2}
          max={2}
          step={0.01}
          value={knobs.ctrPct}
          onChange={(ctrPct) => setKnob({ ctrPct })}
          note={BENCHMARK_NOTES.ctr}
        />
        <Knob
          label="Lead Gen Form rate"
          valueLabel={`${knobs.leadFormPct}% of clicks`}
          min={1}
          max={15}
          step={0.1}
          value={knobs.leadFormPct}
          onChange={(leadFormPct) => setKnob({ leadFormPct })}
          note={BENCHMARK_NOTES.leadForm}
        />
        <Knob
          label="Budget outside the ICP"
          valueLabel={`${knobs.nonIcpPct}%`}
          min={0}
          max={60}
          step={1}
          value={knobs.nonIcpPct}
          onChange={(nonIcpPct) => setKnob({ nonIcpPct })}
          note="Your assumption. LinkedIn does not publish how much of a budget misses the ICP. Lower it when the target account list is the whole buy."
        />
        <Knob
          label="Leads that become MQLs"
          valueLabel={`${knobs.leadToMqlPct}%`}
          min={5}
          max={90}
          step={1}
          value={knobs.leadToMqlPct}
          onChange={(leadToMqlPct) => setKnob({ leadToMqlPct })}
          note="Your assumption. LinkedIn does not publish a lead-to-MQL rate."
        />
        <Knob
          label="MQLs that become SQLs"
          valueLabel={`${state.roiInput.monthlyMqlToSqlRate}%`}
          min={5}
          max={80}
          step={1}
          value={state.roiInput.monthlyMqlToSqlRate}
          onChange={(monthlyMqlToSqlRate) => dispatch({ type: 'UPDATE_ROI_INPUT', patch: { monthlyMqlToSqlRate } })}
          note="Your assumption. An SQL is treated as one opportunity in this chain."
        />
        <Knob
          label="SQLs that close"
          valueLabel={`${state.roiInput.sqlToClosedWonRate}%`}
          min={5}
          max={80}
          step={1}
          value={state.roiInput.sqlToClosedWonRate}
          onChange={(sqlToClosedWonRate) => dispatch({ type: 'UPDATE_ROI_INPUT', patch: { sqlToClosedWonRate } })}
          note="Your win rate. It is not a LinkedIn benchmark."
        />
      </div>
      <p className="text-[11px] text-slate-500">{BENCHMARK_NOTES.sources} {BENCHMARK_NOTES.cpl}</p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {lessons.map((lesson) => (
          <article key={lesson.id} className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <h3 className="text-xs font-semibold text-slate-900">{lesson.title}</h3>
            <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">{lesson.body}</p>
          </article>
        ))}
      </div>

      <div>
        <h3 className="text-sm font-semibold text-slate-900">Mistakes and fixes</h3>
        <ul className="mt-2 space-y-2">
          {mistakes.map((row) => (
            <li key={row.id} className="rounded-xl border border-slate-200 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">{row.mistake}</span>
                <span className={`text-[10px] uppercase tracking-wide ${row.happening ? 'text-amber-700' : 'text-emerald-700'}`}>
                  {row.happening ? 'Happening' : 'Clear'}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600">{row.now} {row.fix}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Knob({
  label,
  valueLabel,
  min,
  max,
  step,
  value,
  onChange,
  note,
}: {
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  note: string;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between gap-2 text-xs font-medium text-slate-700">
        {label}
        <span className="tabular-nums text-slate-900">{valueLabel}</span>
      </span>
      <input
        type="range"
        className="sim-slider w-full mt-2"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <LearnWhy>{note}</LearnWhy>
    </label>
  );
}
