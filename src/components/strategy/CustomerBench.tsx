import { useEffect, useState } from 'react';
import { useSimulation } from '../../context/SimulationContext';
import { INDUSTRY_BENCHMARK_PRESETS } from '../../lib/engine/roiEngine';
import { formatUsd } from '../../lib/strategyBrief';
import {
  agentMoves,
  buildShare,
  challengeLesson,
  encodeShare,
  profileFromIndustry,
  scorePlan,
  withPlayParam,
  type ProspectProfile,
} from '../../lib/playground';

export function CustomerBench() {
  const { state, dispatch, stageMetrics } = useSimulation();
  const [copied, setCopied] = useState(false);
  const [sharedUrl, setSharedUrl] = useState<string | null>(null);
  const [companyDraft, setCompanyDraft] = useState(state.prospect.company);

  useEffect(() => {
    setCompanyDraft(state.prospect.company);
  }, [state.prospect.company]);

  const tiers = state.abmConfig.tierCounts;
  const profile: ProspectProfile = {
    company: state.prospect.company,
    industryId: state.prospect.industryId,
    acv: state.roiInput.avgDealAcv,
    salesCycleDays: state.roiInput.salesCycleDays,
    monthlyBudget: state.abmConfig.monthlyBudget,
    targetAccounts: tiers.TIER_1 + tiers.TIER_2 + tiers.TIER_3,
    committeeSize: state.abmConfig.avgCommitteeSize,
  };

  function play(next: ProspectProfile) {
    dispatch({ type: 'APPLY_PROSPECT', profile: next });
  }

  const moves = agentMoves({
    accounts: state.accounts,
    config: state.abmConfig,
    capi: state.capiInput,
  });
  const score = scorePlan({
    mode: state.abmConfig.mode,
    uploadLagDays: state.capiInput.uploadLagDays,
    salesCycleDays: state.roiInput.salesCycleDays,
    postClickWindowDays: state.capiInput.postClickAttributionWindowDays,
    inPipelineBlocked: stageMetrics.some(
      (stage) => stage.state === 'IN_PIPELINE' && stage.deliveryStatus === 'DELIVERY_BLOCKED'
    ),
    exclusionBlocked: stageMetrics.some(
      (stage) => stage.state === 'SUPPRESSED' && stage.deliveryStatus === 'DELIVERY_BLOCKED'
    ),
    challengeId: state.challengeId,
  });
  const tone = score.points >= 80 ? 'text-emerald-600' : score.points >= 40 ? 'text-amber-600' : 'text-red-600';
  const industry = INDUSTRY_BENCHMARK_PRESETS.find((item) => item.id === profile.industryId);
  const lesson = challengeLesson(state.challengeId, score.points, score.max);

  async function copyLink() {
    const share = buildShare({
      profile: { ...profile, company: companyDraft },
      mode: state.abmConfig.mode,
      threshold: state.abmConfig.engagementThreshold,
      lag: state.capiInput.uploadLagDays,
      window: state.capiInput.postClickAttributionWindowDays,
      challenge: state.challengeId,
      knobs: state.spendKnobs,
    });
    const search = withPlayParam(window.location.search, encodeShare(share));
    const url = `${window.location.origin}${window.location.pathname}?${search}`;
    setSharedUrl(url);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-slate-500">Try it with your company</p>
          <h2 className="mt-1 text-2xl sm:text-[28px] font-semibold tracking-[-0.03em] text-slate-900">
            Make the funnel yours, then play it
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            This is a simulator. Your numbers stay in this browser. The guide below reads those numbers and suggests a move. It does not call LinkedIn, and it does not use an outside model.
          </p>
        </div>
        <div className={`shrink-0 rounded-xl border border-slate-200 px-4 py-3 ${tone}`}>
          <div className="text-[11px] text-slate-500">{score.title}</div>
          <div className="text-3xl font-semibold tabular-nums tracking-tight">
            {score.points}
            <span className="text-base text-slate-400">/{score.max}</span>
          </div>
        </div>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {INDUSTRY_BENCHMARK_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => play(profileFromIndustry(preset.id, companyDraft))}
            className={`px-3 py-1.5 text-xs font-medium rounded-full whitespace-nowrap border ${
              profile.industryId === preset.id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            {preset.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <label className="block sm:col-span-2 lg:col-span-1">
          <span className="text-xs font-medium text-slate-700">Company</span>
          <input
            value={companyDraft}
            aria-label="Company"
            onChange={(event) => setCompanyDraft(event.target.value)}
            onBlur={() => play({ ...profile, company: companyDraft })}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <Field
          label="Average deal"
          suffix={formatUsd(profile.acv)}
          min={5000}
          max={500000}
          step={5000}
          value={profile.acv}
          onChange={(acv) => play({ ...profile, acv })}
        />
        <Field
          label="Sales cycle, days"
          suffix={`${profile.salesCycleDays}d`}
          min={14}
          max={365}
          step={1}
          value={profile.salesCycleDays}
          onChange={(salesCycleDays) => play({ ...profile, salesCycleDays })}
        />
        <Field
          label="Monthly LinkedIn budget"
          suffix={formatUsd(profile.monthlyBudget)}
          min={5000}
          max={200000}
          step={5000}
          value={profile.monthlyBudget}
          onChange={(monthlyBudget) => play({ ...profile, monthlyBudget })}
        />
        <Field
          label="Target accounts"
          suffix={profile.targetAccounts.toLocaleString()}
          min={12}
          max={500}
          step={1}
          value={profile.targetAccounts}
          onChange={(targetAccounts) => play({ ...profile, targetAccounts })}
        />
        <Field
          label="People on the buying committee"
          suffix={`${profile.committeeSize}`}
          min={4}
          max={40}
          step={1}
          value={profile.committeeSize}
          onChange={(committeeSize) => play({ ...profile, committeeSize })}
        />
      </div>
      <p className="text-[11px] text-slate-500">
        Named-account dollars scale from a sample book at a $110,000 deal. That scaling is a planning estimate. {industry?.name ?? 'This industry'} only sets the starting point.
      </p>

      <div className="flex flex-col lg:flex-row gap-4">
        <div className="lg:w-[280px] shrink-0 space-y-2">
          <div className="text-xs font-medium text-slate-700">Challenges</div>
          <ChallengeButton
            active={state.challengeId === 'leaky'}
            label="Fix this leaky funnel"
            detail="A weekly file is still spending on closed accounts."
            onClick={() => dispatch({ type: 'START_CHALLENGE', challengeId: 'leaky' })}
          />
          <ChallengeButton
            active={state.challengeId === 'rescue'}
            label="Rescue the 95-day deal"
            detail="The upload is past 90 days, and the credit window is shorter than the cycle."
            onClick={() => dispatch({ type: 'START_CHALLENGE', challengeId: 'rescue' })}
          />
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_CHALLENGE', challengeId: null })}
            className={`w-full text-left rounded-xl border px-3 py-2 ${
              state.challengeId === null ? 'border-slate-900' : 'border-slate-200'
            }`}
          >
            <div className="text-xs font-semibold text-slate-900">Score my plan</div>
            <div className="text-[11px] text-slate-500">Grade the numbers that are on the funnel now.</div>
          </button>
          {lesson && (
            <article className={`rounded-xl border px-3 py-2 ${lesson.learned ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200 bg-slate-50'}`}>
              <div className="text-xs font-semibold text-slate-900">{lesson.title}</div>
              <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">{lesson.body}</p>
            </article>
          )}
        </div>

        <div className="flex-1 rounded-xl bg-slate-50 border border-slate-200 p-4">
          <div className="text-[11px] font-medium tracking-[0.14em] uppercase text-slate-500">LinkedIn guide</div>
          <h3 className="mt-1 text-base font-semibold text-slate-900">Next move for {companyDraft.trim() || profile.company}</h3>
          {moves.length === 0 ? (
            <p className="mt-2 text-sm text-slate-700">
              This plan clears the checks in the score. Dollar results are still a planning estimate. Read the spend chain to see which assumption is doing the work.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {moves.map((move) => (
                <li key={move.id} className="flex flex-col sm:flex-row sm:items-start gap-2">
                  <div className="flex-1">
                    <div className="text-sm font-semibold text-slate-900">{move.title}</div>
                    <p className="text-xs text-slate-600 leading-relaxed">{move.detail}</p>
                    <p className="mt-1 text-[11px] text-slate-500 leading-relaxed">Why. {move.why}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'APPLY_AGENT_MOVE', moveId: move.id })}
                    className="shrink-0 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg"
                  >
                    {move.applyLabel}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <ul className="mt-3 space-y-1">
            {score.checks.map((check) => (
              <li key={check.id} className="text-[11px] text-slate-500">
                <span className={check.passed ? 'text-emerald-700' : 'text-amber-800'}>
                  {check.passed ? 'Cleared' : 'Open'} · {check.points}/{check.max}
                </span>{' '}
                {check.label}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={copyLink}
          className="px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg"
        >
          {copied ? 'Link copied' : 'Copy a shareable link'}
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg"
        >
          Print or save PDF
        </button>
      </div>
      {sharedUrl && (
        <label className="block text-[11px] text-slate-500">
          Share link
          <input readOnly value={sharedUrl} aria-label="Share link" className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-700" />
        </label>
      )}

      <article id="print-summary" className="print-sheet">
        <p className="text-xs uppercase tracking-wide">LinkedIn ABM simulator</p>
        <h1 className="text-2xl font-semibold">{companyDraft.trim() || profile.company}</h1>
        <p>
          {industry?.name ?? 'Custom'} · {formatUsd(profile.monthlyBudget)} a month · {formatUsd(profile.acv)} average deal · {profile.salesCycleDays}-day cycle · {profile.targetAccounts} target accounts · committee of {profile.committeeSize}
        </p>
        <p>
          {score.title}: {score.points}/{score.max}. Upload lag {state.capiInput.uploadLagDays} days. Credit window {state.capiInput.postClickAttributionWindowDays} days. Lists update by {state.abmConfig.mode === 'API_NATIVE' ? 'live CRM sync' : 'a weekly file'}.
        </p>
        <h2 className="text-lg font-semibold">Checks</h2>
        <ul>
          {score.checks.map((check) => (
            <li key={check.id}>
              {check.passed ? 'Cleared' : 'Open'} — {check.label}. {check.hint}
            </li>
          ))}
        </ul>
        <h2 className="text-lg font-semibold">Guide</h2>
        {moves.length === 0 ? (
          <p>The checks on this page are clear.</p>
        ) : (
          <ul>
            {moves.map((move) => (
              <li key={move.id}>
                {move.title}. {move.detail}
              </li>
            ))}
          </ul>
        )}
        <p>
          People counts use a 70% planning estimate. The 300-person list minimum, the 90-day upload cutoff, and the credit-window lengths are LinkedIn rules. CPM, CTR, and form rate are published benchmarks, not LinkedIn rates. Nothing here was sent to LinkedIn.
        </p>
        {lesson && (
          <p>
            {lesson.title}. {lesson.body}
          </p>
        )}
      </article>
    </section>
  );
}

function Field({
  label,
  suffix,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  suffix: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between gap-2 text-xs font-medium text-slate-700">
        {label}
        <span className="tabular-nums text-slate-900">{suffix}</span>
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
    </label>
  );
}

function ChallengeButton({
  active,
  label,
  detail,
  onClick,
}: {
  active: boolean;
  label: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-left rounded-xl border px-3 py-2 ${active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white'}`}
    >
      <div className="text-xs font-semibold">{label}</div>
      <div className={`text-[11px] ${active ? 'text-slate-200' : 'text-slate-500'}`}>{detail}</div>
    </button>
  );
}
