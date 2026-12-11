import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, SkipForward } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { AudienceFloorBadge } from '../shared/AudienceFloorBadge';
import { formatUsd, operatingScenario } from '../../lib/strategyBrief';
import { allowedPostClickWindows } from '../../lib/engine/constants';
import { LearnWhy } from '../shared/Term';
import {
  BRANCH_LANES,
  FLOW_WEEKS,
  LANE_COPY,
  SPINE_LANES,
  dealSum,
  routeAccount,
  snapshotAtWeek,
  type FlowLane,
} from '../../lib/flowSim';

const SCENARIOS = [
  { id: 'live' as const, presetId: 'enterprise_abm', label: '1. Live CRM sync' },
  { id: 'weekly' as const, presetId: 'manual_agency_leak', label: '2. Weekly lists' },
  { id: 'late' as const, presetId: 'broken_quarterly_etl', label: '3. Late upload' },
];

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  return reduced;
}

export function PlayableFunnel() {
  const { state, dispatch, stageMetrics, wastedSpend } = useSimulation();
  const reduced = useReducedMotion();
  const [week, setWeek] = useState(FLOW_WEEKS - 1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [selectedLane, setSelectedLane] = useState<FlowLane>('paused');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const capiSlice = useMemo(
    () => ({
      uploadLagDays: state.capiInput.uploadLagDays,
      daysSinceTouchpoint: state.capiInput.daysSinceTouchpoint,
      postClickAttributionWindowDays: state.capiInput.postClickAttributionWindowDays,
    }),
    [state.capiInput]
  );

  const routes = useMemo(
    () => state.accounts.map((account) => routeAccount(account, stageMetrics, state.abmConfig, capiSlice)),
    [state.accounts, stageMetrics, state.abmConfig, capiSlice]
  );
  const shots = useMemo(() => snapshotAtWeek(routes, week), [routes, week]);
  const selected = shots.find((shot) => shot.route.accountId === selectedId) ?? null;
  const laneShots = shots.filter((shot) => shot.lane === selectedLane);
  const scenario = operatingScenario({
    mode: state.abmConfig.mode,
    uploadLagDays: state.capiInput.uploadLagDays,
  });

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setWeek((current) => {
        if (current >= FLOW_WEEKS - 1) {
          setPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, speed === 2 ? 420 : 850);
    return () => window.clearInterval(timer);
  }, [playing, speed]);

  function startPlay() {
    setWeek((current) => (current >= FLOW_WEEKS - 1 ? 0 : current));
    setPlaying(true);
  }

  function inject(kind: 'visit' | 'lead' | 'won' | 'rival') {
    const account =
      state.accounts.find((item) => item.id === selectedId) ??
      state.accounts.find((item) => item.state !== 'SUPPRESSED') ??
      state.accounts[0];
    if (!account) return;
    setSelectedId(account.id);
    if (kind === 'visit') {
      dispatch({ type: 'INCREMENT_ENGAGEMENT', accountId: account.id });
      setBanner(`${account.name} got a site visit. Watch whether it clears your threshold.`);
    } else if (kind === 'lead') {
      dispatch({ type: 'SUBMIT_LEAD_FORM', accountId: account.id });
      setBanner(`${account.name} filled in a Lead Gen Form.`);
    } else if (kind === 'won') {
      dispatch({ type: 'MARK_CRM_STAGE', accountId: account.id, stage: 'CLOSED_WON' });
      setBanner(`${account.name} closed. Credit depends on the upload lag and the window.`);
    } else {
      const ad = state.competitorAds[0];
      if (ad) dispatch({ type: 'DEPLOY_COUNTER_PLAY', adId: ad.id });
      setBanner('A rival ad is still in market. Engaged accounts are the ones who will see both.');
    }
  }

  const pipeline = dealSum(shots, ['lead', 'opportunity']);
  const credited = dealSum(shots, ['credited']);
  const pausedPeople = stageMetrics
    .filter((stage) => stage.deliveryStatus === 'DELIVERY_BLOCKED')
    .map((stage) => `${stage.label.split(' / ')[0]} · add ${stage.deficitToFloor}`);

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-slate-500">
            Play the funnel
          </p>
          <h2 className="mt-1 text-2xl sm:text-[28px] font-semibold tracking-[-0.03em] text-slate-900">
            Where each account goes, week by week
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Plan for {state.prospect.company}. Dots are the accounts you can act on. Press play to
            watch them move. Lists under 300 people peel off to paused. That 300 is a LinkedIn
            rule. Deal values are a planning estimate for these named accounts.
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

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={playing ? () => setPlaying(false) : startPlay}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg"
          aria-pressed={playing}
        >
          {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {playing ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setWeek((current) => Math.min(FLOW_WEEKS - 1, current + 1));
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg"
        >
          <SkipForward className="w-3.5 h-3.5" />
          Step
        </button>
        <div className="inline-flex p-1 bg-slate-100 rounded-lg">
          {([1, 2] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setSpeed(value)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                speed === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {value}×
            </button>
          ))}
        </div>
        <label className="flex-1 min-w-[180px] flex items-center gap-2 text-xs text-slate-600">
          <span className="whitespace-nowrap tabular-nums">Week {week + 1}/{FLOW_WEEKS}</span>
          <input
            type="range"
            min={0}
            max={FLOW_WEEKS - 1}
            step={1}
            value={week}
            aria-label="Week of the funnel"
            onChange={(event) => {
              setPlaying(false);
              setWeek(Number(event.target.value));
            }}
            className="sim-slider w-full"
          />
        </label>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl overflow-hidden">
        <Counter label="Pipeline this week" value={formatUsd(pipeline)} note="Planning estimate" tone="neutral" />
        <Counter
          label={state.abmConfig.mode === 'API_NATIVE' ? 'Waste a weekly list would leak' : 'Waste still leaking'}
          value={formatUsd(wastedSpend.manualWeeklyWaste)}
          note={state.abmConfig.mode === 'API_NATIVE' ? 'Live sync avoids it · estimate' : 'Until the file uploads · estimate'}
          tone={state.abmConfig.mode === 'API_NATIVE' ? 'good' : 'bad'}
        />
        <Counter label="Credited revenue" value={formatUsd(credited)} note="Inside the window · estimate" tone="good" />
        <Counter
          label="Not credited or rejected"
          value={formatUsd(dealSum(shots, ['outside_window', 'upload_late']))}
          note="Credit rules, these accounts"
          tone="warn"
        />
      </div>

      <p className="text-[11px] text-slate-500 sm:hidden">Swipe sideways to see every stage.</p>
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[760px] space-y-3">
          <div className="grid grid-cols-5 gap-2">
            {SPINE_LANES.map((lane) => (
              <LaneCard
                key={lane}
                lane={lane}
                shots={shots.filter((shot) => shot.lane === lane)}
                selected={selectedLane === lane}
                selectedId={selectedId}
                reduced={reduced}
                onLane={() => {
                  setSelectedLane(lane);
                  setSelectedId(null);
                }}
                onAccount={(id) => {
                  setSelectedLane(lane);
                  setSelectedId(id);
                }}
              />
            ))}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {BRANCH_LANES.map((lane) => (
              <LaneCard
                key={lane}
                lane={lane}
                shots={shots.filter((shot) => shot.lane === lane)}
                selected={selectedLane === lane}
                selectedId={selectedId}
                reduced={reduced}
                branch
                onLane={() => {
                  setSelectedLane(lane);
                  setSelectedId(null);
                }}
                onAccount={(id) => {
                  setSelectedLane(lane);
                  setSelectedId(id);
                }}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
        {stageMetrics.map((stage) => (
          <div key={stage.state} className="rounded-xl border border-slate-200 px-3 py-2">
            <div className="text-xs font-semibold text-slate-900">{stage.label}</div>
            <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              {stage.accountCount} accounts · {stage.estimatedMatchedMembers.toLocaleString()} people
            </div>
            <div className="mt-1">
              <AudienceFloorBadge
                status={stage.deliveryStatus}
                matchedMembers={stage.estimatedMatchedMembers}
                deficit={stage.deficitToFloor}
                exclusion={stage.state === 'SUPPRESSED'}
              />
            </div>
          </div>
        ))}
      </div>
      {pausedPeople.length > 0 && (
        <p className="text-xs text-amber-800">
          Paused lists: {pausedPeople.join(' · ')}. People counts are a planning estimate.
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Slider
            label="Monthly budget"
            valueLabel={formatUsd(state.abmConfig.monthlyBudget)}
            min={5000}
            max={200000}
            step={5000}
            value={state.abmConfig.monthlyBudget}
            onChange={(value) => {
              dispatch({ type: 'UPDATE_ABM_CONFIG', patch: { monthlyBudget: value } });
              dispatch({ type: 'UPDATE_ROI_INPUT', patch: { monthlyAdSpend: value } });
            }}
          />
          <LearnWhy>
            Budget is the start of the spend chain above. Impressions are that budget, after the ICP and paused-list leaks, divided by the CPM you set.
          </LearnWhy>
          <Slider
            label="Visits before aware becomes engaged"
            valueLabel={`${state.abmConfig.engagementThreshold}`}
            min={1}
            max={10}
            step={1}
            value={state.abmConfig.engagementThreshold}
            onChange={(value) => dispatch({ type: 'UPDATE_ABM_CONFIG', patch: { engagementThreshold: value } })}
          />
          <Slider
            label="Days until the CRM upload"
            valueLabel={`${state.capiInput.uploadLagDays}d`}
            min={0}
            max={120}
            step={1}
            value={state.capiInput.uploadLagDays}
            onChange={(value) => {
              dispatch({ type: 'UPDATE_CAPI_INPUT', patch: { uploadLagDays: value } });
              dispatch({ type: 'UPDATE_ROI_INPUT', patch: { crmSyncLagDays: value } });
            }}
          />
          <LearnWhy>
            LinkedIn rejects a conversion older than 90 days. That cutoff is a rule. Past it, closed-won revenue in the chain drops to zero no matter how long the credit window is.
          </LearnWhy>
          <div>
            <div className="text-xs font-medium text-slate-700">How lists update</div>
            <div className="mt-2 inline-flex p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_ABM_MODE', mode: 'API_NATIVE' })}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md ${
                  state.abmConfig.mode === 'API_NATIVE' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Live CRM sync
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_ABM_MODE', mode: 'MANUAL_AGENCY' })}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md ${
                  state.abmConfig.mode === 'MANUAL_AGENCY' ? 'bg-white text-red-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                Weekly file
              </button>
            </div>
            <div className="mt-2">
              <div className="text-[11px] text-slate-500">Credit window. LinkedIn starts it at 30 days.</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {allowedPostClickWindows(state.capiInput.conversionType).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: 'UPDATE_CAPI_INPUT',
                        patch: { postClickAttributionWindowDays: days },
                      })
                    }
                    className={`px-2 py-1 text-[11px] font-medium rounded-md border ${
                      state.capiInput.postClickAttributionWindowDays === days
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {days}d
                  </button>
                ))}
              </div>
            </div>
            <LearnWhy>
              The credit window is a LinkedIn rule on the conversion. A new rule starts at 30 days. A qualified lead or a purchase can be longer. If the sales cycle is longer than the window, the upload can succeed and the deal stays uncredited. The funnel’s “Not credited” lane is that outcome for the named accounts.
            </LearnWhy>
          </div>
        </div>

        <aside className="lg:col-span-2 rounded-xl bg-slate-50 border border-slate-200 p-4">
          {selected ? (
            <>
              <div className="text-[11px] text-slate-500">{LANE_COPY[selected.lane].title}</div>
              <h3 className="text-base font-semibold text-slate-900">{selected.route.name}</h3>
              <p className="mt-1 text-xs text-slate-700 leading-relaxed">{selected.route.reason}</p>
              <p className="mt-2 text-xs text-slate-900 leading-relaxed">
                <span className="font-semibold">What to do. </span>
                {selected.route.advice}
              </p>
            </>
          ) : (
            <>
              <div className="text-[11px] text-slate-500">This stage</div>
              <h3 className="text-base font-semibold text-slate-900">{LANE_COPY[selectedLane].title}</h3>
              <p className="mt-1 text-xs text-slate-700 leading-relaxed">{LANE_COPY[selectedLane].hint}</p>
              <p className="mt-2 text-xs text-slate-500">
                {laneShots.length === 0
                  ? 'No named account is here this week.'
                  : laneShots.map((shot) => shot.route.name).join(', ')}
              </p>
            </>
          )}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Inject label="Site visit" onClick={() => inject('visit')} />
            <Inject label="Lead Gen Form" onClick={() => inject('lead')} />
            <Inject label="Deal closes" onClick={() => inject('won')} />
            <Inject label="Rival ad" onClick={() => inject('rival')} />
          </div>
          {state.abmConfig.mode === 'MANUAL_AGENCY' && (
            <button
              type="button"
              onClick={() => dispatch({ type: 'RUN_MANUAL_CSV_SYNC' })}
              className="mt-2 text-xs font-medium text-slate-800 underline"
            >
              Upload the weekly list
            </button>
          )}
          {banner && <p className="mt-2 text-xs text-slate-600">{banner}</p>}
        </aside>
      </div>
    </section>
  );
}

function LaneCard({
  lane,
  shots,
  selected,
  selectedId,
  reduced,
  branch = false,
  onLane,
  onAccount,
}: {
  lane: FlowLane;
  shots: ReturnType<typeof snapshotAtWeek>;
  selected: boolean;
  selectedId: string | null;
  reduced: boolean;
  branch?: boolean;
  onLane: () => void;
  onAccount: (id: string) => void;
}) {
  const tone =
    lane === 'credited'
      ? 'border-emerald-300'
      : lane === 'paused' || lane === 'outside_window'
        ? 'border-amber-300'
        : lane === 'upload_late'
          ? 'border-red-300'
          : lane === 'excluded'
            ? 'border-slate-300'
            : 'border-slate-200';
  return (
    <div className={`rounded-xl border bg-white p-2.5 ${tone} ${selected ? 'ring-2 ring-slate-900' : ''} ${branch ? 'bg-slate-50' : ''}`}>
      <button type="button" onClick={onLane} className="w-full text-left">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-900">{LANE_COPY[lane].title}</span>
          <span className="text-[11px] tabular-nums text-slate-500">{shots.length}</span>
        </div>
      </button>
      <div className="mt-2 flex flex-wrap gap-1 min-h-8">
        {shots.map((shot) => {
          const initials = shot.route.name
            .split(' ')
            .slice(0, 2)
            .map((part) => part[0])
            .join('');
          const active = shot.route.accountId === selectedId;
          return (
            <button
              key={shot.route.accountId}
              type="button"
              title={shot.route.name}
              onClick={() => onAccount(shot.route.accountId)}
              className={`h-7 w-7 rounded-full text-[10px] font-semibold border ${
                reduced ? '' : 'token-pop'
              } ${active ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-300'}`}
            >
              {initials}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Counter({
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
    tone === 'good' ? 'text-emerald-600' : tone === 'bad' ? 'text-red-600' : tone === 'warn' ? 'text-amber-600' : 'text-slate-900';
  return (
    <div className="px-3 py-2.5 border-b border-r border-slate-200">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className={`mt-0.5 text-xl font-semibold tabular-nums ${color}`}>{value}</div>
      <div className="text-[11px] text-slate-400">{note}</div>
    </div>
  );
}

function Slider({
  label,
  valueLabel,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-xs font-medium text-slate-700">
        {label}
        <span className="tabular-nums text-slate-900">{valueLabel}</span>
      </span>
      <input
        type="range"
        className="sim-slider mt-2 w-full"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function Inject({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="px-2 py-1 text-[11px] font-medium rounded-md bg-white border border-slate-200 text-slate-800"
    >
      {label}
    </button>
  );
}
