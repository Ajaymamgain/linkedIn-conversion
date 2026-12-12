import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, SkipForward } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { formatUsd, operatingScenario } from '../../lib/strategyBrief';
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
  { id: 'live' as const, presetId: 'enterprise_abm', label: 'Live Sync' },
  { id: 'weekly' as const, presetId: 'manual_agency_leak', label: 'Weekly Lists' },
  { id: 'late' as const, presetId: 'broken_quarterly_etl', label: 'Late Upload' },
];

const SHORT_LANE_HINT: Record<FlowLane, string> = {
  target: 'In your target account list.',
  aware: 'Engaging with ads or site pages.',
  matched: 'Active audience (300+ matched people).',
  lead: 'Submitted a Lead Gen Form or qualified.',
  opportunity: 'Active pipeline deal.',
  credited: 'Closed and credited within lookback & 90d upload limit.',
  paused: 'Paused — under LinkedIn’s 300-person minimum.',
  excluded: 'Suppressed from ads after closing.',
  outside_window: 'Saved, but closed past the attribution window.',
  upload_late: 'Rejected — uploaded more than 90 days after closing.',
};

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
    () =>
      state.accounts.map((account) =>
        routeAccount(account, stageMetrics, state.abmConfig, capiSlice)
      ),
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

  function inject(kind: 'visit' | 'lead' | 'won') {
    const account =
      state.accounts.find((item) => item.id === selectedId) ??
      state.accounts.find((item) => item.state !== 'SUPPRESSED') ??
      state.accounts[0];
    if (!account) return;
    setSelectedId(account.id);
    if (kind === 'visit') {
      dispatch({ type: 'INCREMENT_ENGAGEMENT', accountId: account.id });
      setBanner(`${account.name}: +1 interaction logged.`);
    } else if (kind === 'lead') {
      dispatch({ type: 'SUBMIT_LEAD_FORM', accountId: account.id });
      setBanner(`${account.name}: Lead Gen Form submitted.`);
    } else {
      dispatch({ type: 'MARK_CRM_STAGE', accountId: account.id, stage: 'CLOSED_WON' });
      setBanner(`${account.name}: Deal closed won.`);
    }
  }

  const pipeline = dealSum(shots, ['lead', 'opportunity']);
  const credited = dealSum(shots, ['credited']);
  const uncredited = dealSum(shots, ['outside_window', 'upload_late']);

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Live Account Funnel
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-600">
            Press play to watch target accounts move—or click any dot to inspect why it moved or paused.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start shrink-0">
          {SCENARIOS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => dispatch({ type: 'SELECT_ROI_PRESET', presetId: item.presetId })}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                scenario === item.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Playback & Quick Event Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={playing ? () => setPlaying(false) : startPlay}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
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
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-lg whitespace-nowrap"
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
              className={`px-2 py-1 text-xs font-medium rounded-md ${
                speed === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {value}×
            </button>
          ))}
        </div>

        <label className="flex-1 min-w-[160px] flex items-center gap-2 text-xs text-slate-600">
          <span className="whitespace-nowrap font-mono tabular-nums">
            Week {week + 1}/{FLOW_WEEKS}
          </span>
          <input
            type="range"
            min={0}
            max={FLOW_WEEKS - 1}
            step={1}
            value={week}
            aria-label="Funnel week"
            onChange={(event) => {
              setPlaying(false);
              setWeek(Number(event.target.value));
            }}
            className="sim-slider w-full"
          />
        </label>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => inject('visit')}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-white border border-slate-200 hover:border-[#0A66C2] hover:text-[#0A66C2] text-slate-700 whitespace-nowrap"
          >
            +1 Visit
          </button>
          <button
            type="button"
            onClick={() => inject('lead')}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#0A66C2]/5 border border-[#0A66C2]/25 hover:bg-[#0A66C2]/10 text-[#0A66C2] whitespace-nowrap"
          >
            Lead Form
          </button>
          <button
            type="button"
            onClick={() => inject('won')}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/70 text-emerald-700 whitespace-nowrap"
          >
            Deal Won
          </button>
        </div>
      </div>

      {/* Compact 4-Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl divide-y lg:divide-y-0 divide-x divide-slate-200">
        <Counter label="Open Pipeline" value={formatUsd(pipeline)} tone="neutral" />
        <Counter
          label={state.abmConfig.mode === 'API_NATIVE' ? 'Weekly Waste Avoided' : 'Weekly Waste Leaking'}
          value={formatUsd(wastedSpend.manualWeeklyWaste)}
          tone={state.abmConfig.mode === 'API_NATIVE' ? 'good' : 'bad'}
        />
        <Counter label="Credited Revenue" value={formatUsd(credited)} tone="good" />
        <Counter label="Uncredited / Rejected" value={formatUsd(uncredited)} tone="warn" />
      </div>

      {/* Visual Funnel Lanes */}
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[740px] space-y-2.5">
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

      {/* Concise 1-Row Inspector Strip */}
      <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="text-slate-700">
          {selected ? (
            <>
              <strong className="text-slate-900">{selected.route.name}</strong>{' '}
              <span className="text-slate-400">·</span>{' '}
              <span className="font-medium text-slate-800">{LANE_COPY[selected.lane].title}</span>{' '}
              <span className="text-slate-400">·</span>{' '}
              <span>{SHORT_LANE_HINT[selected.lane]}</span>
            </>
          ) : (
            <>
              <strong className="text-slate-900">{LANE_COPY[selectedLane].title}</strong>{' '}
              <span className="text-slate-400">·</span>{' '}
              <span>{SHORT_LANE_HINT[selectedLane]}</span>
              {laneShots.length > 0 && (
                <span className="text-slate-500">
                  {' '}
                  ({laneShots.map((shot) => shot.route.name).join(', ')})
                </span>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {banner && <span className="text-[#0A66C2] font-medium">{banner}</span>}
          {state.abmConfig.mode === 'MANUAL_AGENCY' && (
            <button
              type="button"
              onClick={() => dispatch({ type: 'RUN_MANUAL_CSV_SYNC' })}
              className="font-semibold text-red-700 hover:text-red-800 underline whitespace-nowrap"
            >
              Upload Weekly List
            </button>
          )}
        </div>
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
    <div
      className={`rounded-xl border p-2.5 ${tone} ${
        selected ? 'ring-2 ring-slate-900' : ''
      } ${branch ? 'bg-slate-50' : 'bg-white'}`}
    >
      <button type="button" onClick={onLane} className="w-full text-left">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-900 truncate">
            {LANE_COPY[lane].title}
          </span>
          <span className="text-[11px] font-mono tabular-nums text-slate-500">{shots.length}</span>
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
              className={`h-7 w-7 rounded-full text-[10px] font-semibold border transition-colors ${
                reduced ? '' : 'token-pop'
              } ${
                active
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-[#0A66C2]'
              }`}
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
  tone,
}: {
  label: string;
  value: string;
  tone: 'good' | 'bad' | 'warn' | 'neutral';
}) {
  const color =
    tone === 'good'
      ? 'text-emerald-700'
      : tone === 'bad'
        ? 'text-red-700'
        : tone === 'warn'
          ? 'text-amber-700'
          : 'text-slate-900';
  return (
    <div className="px-4 py-3">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className={`mt-0.5 font-mono text-xl font-bold tabular-nums ${color}`}>{value}</div>
    </div>
  );
}
