import { useState } from 'react';
import { useSimulation } from '../../context/SimulationContext';
import {
  buildStrategyRecommendations,
  formatUsd,
  operatingScenario,
  summarizeOutcomes,
  type OperatingScenario,
} from '../../lib/strategyBrief';
import { scrollToSection } from '../layout/Header';

const TABS = [
  { id: 'gap', label: '1. The gap' },
  { id: 'plan', label: '2. Operating plan' },
  { id: 'rules', label: '3. LinkedIn rules' },
] as const;

const SCENARIOS: { id: OperatingScenario; presetId: string; label: string }[] = [
  { id: 'live', presetId: 'enterprise_abm', label: '1. Live CRM sync' },
  { id: 'weekly', presetId: 'manual_agency_leak', label: '2. Weekly lists' },
  { id: 'late', presetId: 'broken_quarterly_etl', label: '3. Late upload' },
];

export function ExecutiveBrief() {
  const { state, dispatch, stageMetrics, wastedSpend, roiSavings, capiResult } = useSimulation();
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('gap');
  const outcomes = summarizeOutcomes(state.abmConfig, stageMetrics, roiSavings, wastedSpend);
  const notes = buildStrategyRecommendations(
    state.abmConfig,
    stageMetrics,
    state.capiInput,
    capiResult,
    wastedSpend
  );
  const scenario = operatingScenario({
    mode: state.abmConfig.mode,
    uploadLagDays: state.capiInput.uploadLagDays,
  });
  const exclusion = stageMetrics.find((stage) => stage.state === 'SUPPRESSED');
  const blocked = stageMetrics.filter((stage) => stage.deliveryStatus === 'DELIVERY_BLOCKED').length;

  const gapCards = [
    {
      title: 'Closed accounts stay in market',
      body: `A weekly file leaves about ${formatUsd(outcomes.weeklyWasteIfManual)} on closed or disqualified accounts each week. That dollar figure is a planning estimate. A live CRM sync stops it.`,
    },
    {
      title: 'Short lists do not run',
      body:
        blocked > 0
          ? `${blocked} lists are under 300 people, so LinkedIn will not use them. The exclusion list needs ${exclusion?.deficitToFloor.toLocaleString() ?? 'more'} more contacts. People counts are a planning estimate.`
          : 'Every list in this plan is at or above 300 people, which is the LinkedIn minimum to run or exclude.',
    },
    {
      title: 'The click cookie ends at day 30',
      body: 'LinkedIn’s click cookie lasts 30 days. Saving the click ID in the CRM can keep the match for a year. That saved ID is separate from the credit window.',
    },
    {
      title: 'A late upload is not credited',
      body: `This deal is on day ${state.capiInput.daysSinceTouchpoint}. The credit window is ${capiResult.applicableLookbackDays} days, and the CRM waits ${state.capiInput.uploadLagDays} days to upload. LinkedIn rejects an upload older than 90 days.`,
    },
  ];

  const ruleCards = [
    {
      title: '300 people before a list can run',
      body: 'LinkedIn rule. Company lists, contact lists, website visitor lists, and exclusion lists all need 300 matched people. Below that, delivery is blocked.',
    },
    {
      title: 'Credit window starts at 30 days',
      body: 'LinkedIn rule. You choose 1, 7, 30, or 90 days. A qualified lead or a purchase can also use 180 or 365. The longer window is a setting, not an automatic one.',
    },
    {
      title: '90 days is the upload limit',
      body: 'LinkedIn rule. A conversion older than 90 days is rejected. Day 90 still counts. The credit window does not extend this limit.',
    },
    {
      title: 'Dollars and match rates are estimates',
      body: 'Planning estimate. Reach, pipeline, waste avoided, and return on this page are this planner’s math. LinkedIn does not report those figures here.',
    },
  ];

  const planCards = [
    ...notes.map((note) => ({ title: note.title, body: note.detail })),
    ...gapCards,
  ].slice(0, 4);

  const cards = tab === 'plan' ? planCards : tab === 'rules' ? ruleCards : gapCards;

  return (
    <div className="space-y-8">
      <article className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-slate-500">
            Marketing brief · LinkedIn account-based ads · planning estimates labeled
          </p>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start overflow-x-auto max-w-full">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  tab === item.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <h1 className="mt-4 max-w-3xl text-[28px] sm:text-[34px] leading-[1.15] font-semibold tracking-[-0.03em] text-slate-900">
          The list that should stop the spend is the one LinkedIn will not run
        </h1>
        <p className="mt-3 max-w-3xl text-sm sm:text-[15px] leading-relaxed text-slate-600">
          A live CRM sync can pull closed accounts out of market. A weekly file cannot, and an
          exclusion list under 300 people is ignored. Deals that wait more than 90 days for an
          upload are not credited. The numbers below are a planning estimate unless a sentence
          says it is a LinkedIn rule.
        </p>

        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl overflow-hidden">
          <Metric
            label="People you can reach"
            value={outcomes.reachablePeople.toLocaleString()}
            note="Planning estimate"
            tone="good"
          />
          <Metric
            label="Weekly waste if lists lag"
            value={formatUsd(outcomes.weeklyWasteIfManual)}
            note="Planning estimate"
            tone="bad"
          />
          <Metric
            label="Deals LinkedIn can match"
            value={`${outcomes.attributionCoveragePct}%`}
            note="Planning estimate"
            tone={outcomes.attributionCoveragePct >= 50 ? 'good' : 'warn'}
          />
          <Metric
            label="Return on ad spend"
            value={`${outcomes.roas.toFixed(1)}x`}
            note="Planning estimate"
            tone="neutral"
          />
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {cards.map((card, index) => (
            <div key={card.title} className="rounded-xl bg-slate-50 border border-slate-200/80 p-4">
              <h2 className="text-sm font-semibold text-slate-900">
                {index + 1}. {card.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{card.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Owner: demand and marketing ops. Lists, credit windows, and the upload cutoff are
            LinkedIn rules. Dollars are a planning estimate.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                dispatch({ type: 'SELECT_ROI_PRESET', presetId: 'enterprise_abm' });
                scrollToSection('accounts');
              }}
              className="px-3.5 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
            >
              Run live CRM sync
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('audiences')}
              className="px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-900"
            >
              Review audiences →
            </button>
          </div>
        </div>
      </article>

      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
              Live account floor
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Switch the operating case, then move an account. Reach, waste, and credit update
              with the case you pick.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start overflow-x-auto max-w-full">
            {SCENARIOS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => dispatch({ type: 'SELECT_ROI_PRESET', presetId: item.presetId })}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  scenario === item.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-2 py-3 grid grid-cols-2 lg:grid-cols-5 lg:divide-x divide-slate-200">
          <Strip label="Monthly budget" value={formatUsd(outcomes.monthlySpend)} />
          <Strip label="Extra annual pipeline" value={formatUsd(outcomes.annualPipeline)} accent />
          <Strip label="Waste avoided / year" value={formatUsd(outcomes.annualWasteAvoided)} />
          <Strip
            label="Accounts in market"
            value={stageMetrics
              .filter((stage) => stage.state !== 'SUPPRESSED')
              .reduce((sum, stage) => sum + stage.accountCount, 0)
              .toLocaleString()}
          />
          <Strip label="Credit window" value={`${capiResult.applicableLookbackDays}d`} />
        </div>
      </section>
    </div>
  );
}

function Metric({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: string;
  note: string;
  tone: 'good' | 'bad' | 'warn' | 'neutral';
}) {
  const color =
    tone === 'good'
      ? 'text-emerald-600'
      : tone === 'bad'
        ? 'text-red-600'
        : tone === 'warn'
          ? 'text-amber-600'
          : 'text-slate-900';
  return (
    <div className="px-4 py-3 border-b border-r border-slate-200 last:border-r-0 lg:border-b-0">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tracking-tight tabular-nums ${color}`}>{value}</div>
      <div className="text-[11px] text-slate-400">{note}</div>
    </div>
  );
}

function Strip({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="px-3 py-1">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className={`mt-0.5 text-lg font-semibold tabular-nums ${accent ? 'text-emerald-600' : 'text-slate-900'}`}>
        {value}
      </div>
    </div>
  );
}
