import { Building2 } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { INDUSTRY_BENCHMARK_PRESETS } from '../../lib/engine/roiEngine';
import {
  buildStrategyRecommendations,
  formatUsd,
  summarizeOutcomes,
} from '../../lib/strategyBrief';

export function StrategyBrief() {
  const { state, dispatch, stageMetrics, wastedSpend, roiSavings, capiResult } = useSimulation();
  const outcomes = summarizeOutcomes(state.abmConfig, stageMetrics, roiSavings, wastedSpend);
  const notes = buildStrategyRecommendations(
    state.abmConfig,
    stageMetrics,
    state.capiInput,
    capiResult,
    wastedSpend
  );
  const industry = INDUSTRY_BENCHMARK_PRESETS.find((item) => item.id === state.activeIndustryId);

  return (
    <div className="space-y-8">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold tracking-wide uppercase text-[#0A66C2]">
          LinkedIn ABM plan
        </p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
          What this plan is likely to return
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
          Start with the outcome, then walk the six decisions below. LinkedIn rules are called
          out in plain language. Dollar figures, match rates, and audience sizes marked as
          planning estimates are this simulator’s math, not numbers LinkedIn reports.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <Outcome
          label="Monthly budget"
          value={formatUsd(outcomes.monthlySpend)}
          note="Your input"
        />
        <Outcome
          label="People you can reach"
          value={outcomes.reachablePeople.toLocaleString()}
          note="Planning estimate"
        />
        <Outcome
          label="Deals LinkedIn can match"
          value={`${outcomes.attributionCoveragePct}%`}
          note="Planning estimate"
        />
        <Outcome
          label="Extra annual pipeline"
          value={formatUsd(outcomes.annualPipeline)}
          note="Planning estimate, live CRM sync"
        />
        <Outcome
          label="Waste avoided per year"
          value={formatUsd(outcomes.annualWasteAvoided)}
          note="Planning estimate"
        />
        <Outcome
          label="Return on ad spend"
          value={`${outcomes.roas.toFixed(1)}x`}
          note="Planning estimate"
        />
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">What to do next</h2>
        <div className="grid gap-3">
          {notes.map((note) => (
            <article
              key={note.title}
              className={`rounded-xl border px-4 py-3 ${
                note.tone === 'warning'
                  ? 'bg-amber-50 border-amber-200'
                  : 'bg-emerald-50 border-emerald-200'
              }`}
            >
              <h3
                className={`text-sm font-semibold ${
                  note.tone === 'warning' ? 'text-amber-950' : 'text-emerald-950'
                }`}
              >
                {note.title}
              </h3>
              <p
                className={`mt-1 text-sm leading-relaxed ${
                  note.tone === 'warning' ? 'text-amber-950/90' : 'text-emerald-950/90'
                }`}
              >
                {note.detail}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <Building2 className="w-4 h-4 text-[#0A66C2]" aria-hidden="true" />
          Starting point
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {INDUSTRY_BENCHMARK_PRESETS.map((item) => {
            const selected = state.activeIndustryId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  dispatch({ type: 'SELECT_INDUSTRY_BENCHMARK', industryId: item.id })
                }
                className={`text-left p-3.5 rounded-xl border transition-colors ${
                  selected
                    ? 'bg-[#0A66C2]/5 border-[#0A66C2]'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="text-sm font-semibold text-slate-900">{item.name}</div>
                <div className="mt-1 text-xs text-slate-600">{item.benchmarkLine}</div>
                <p className="mt-1 text-xs text-slate-500 leading-snug">{item.tagline}</p>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-slate-500">
          Now planning {industry?.name ?? 'a custom mix'}. Change a number in any step and the
          outcomes above update.
        </p>
      </section>
    </div>
  );
}

function Outcome({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1 text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
        {value}
      </div>
      <div className="mt-1 text-[11px] text-slate-500">{note}</div>
    </div>
  );
}

export function StepHeading({
  step,
  title,
  children,
}: {
  step: string;
  title: string;
  children: string;
}) {
  return (
    <div className="max-w-3xl pb-2">
      <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-slate-500">{step}</p>
      <h2 className="mt-1 text-2xl sm:text-[28px] font-semibold tracking-[-0.03em] text-slate-900">
        {title}
      </h2>
      <p className="mt-2 text-sm text-slate-600 leading-relaxed">{children}</p>
    </div>
  );
}
