import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSimulation } from '../../context/SimulationContext';
import type { AccountState } from '../../lib/types';
import { LINKEDIN_CONSTANTS } from '../../lib/engine/constants';
import { AudienceFloorBadge } from '../shared/AudienceFloorBadge';

const STAGE_LABEL: Record<AccountState, string> = {
  COLD: 'Cold',
  ENGAGED: 'Engaged',
  IN_PIPELINE: 'In pipeline',
  SUPPRESSED: 'Closed',
};

const STAGE_FILTERS: { id: 'ALL' | AccountState; label: string }[] = [
  { id: 'ALL', label: 'All Accounts' },
  { id: 'COLD', label: 'Cold' },
  { id: 'ENGAGED', label: 'Engaged' },
  { id: 'IN_PIPELINE', label: 'In-Pipeline' },
  { id: 'SUPPRESSED', label: 'Suppressed' },
];

export function Tab1AbmStateMachine({
  part = 'all',
}: {
  part?: 'setup' | 'audiences' | 'leads' | 'spend' | 'all';
} = {}) {
  const { state, dispatch, stageMetrics, wastedSpend } = useSimulation();
  const { abmConfig, accounts } = state;
  const [stageFilter, setStageFilter] = useState<'ALL' | AccountState>('ALL');

  const blockedStages = useMemo(
    () => stageMetrics.filter((s) => s.deliveryStatus === 'DELIVERY_BLOCKED'),
    [stageMetrics]
  );

  const pendingSyncCount = useMemo(
    () => accounts.filter((a) => a.pendingManualState && a.pendingManualState !== a.state).length,
    [accounts]
  );

  const filteredAccounts = useMemo(
    () =>
      stageFilter === 'ALL'
        ? accounts
        : accounts.filter((a) => a.state === stageFilter),
    [accounts, stageFilter]
  );

  const spendChartData = useMemo(
    () => [
      {
        name: 'Manual Weekly Spreadsheets',
        weeklyWaste: wastedSpend.manualWeeklyWaste,
        monthlyWaste: wastedSpend.manualMonthlyWaste,
        fill: '#DC2626',
      },
      {
        name: 'Automated CRM Sync',
        weeklyWaste: wastedSpend.apiNativeWaste,
        monthlyWaste: wastedSpend.apiNativeWaste,
        fill: '#059669',
      },
    ],
    [wastedSpend]
  );

  const totalConfiguredAccounts =
    abmConfig.tierCounts.TIER_1 +
    abmConfig.tierCounts.TIER_2 +
    abmConfig.tierCounts.TIER_3;

  const showSetup = part === 'all' || part === 'setup';
  const showAudiences = part === 'all' || part === 'audiences';
  const showSpend = part === 'all' || part === 'spend';
  const showLeads = part === 'all' || part === 'leads';

  return (
    <div className="space-y-8">
      {(part === 'all' || showSetup) && (
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-2">
        {part === 'all' && (
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900">
            Account funnel and wasted ad spend
          </h2>
          <p className="mt-1.5 text-sm sm:text-[15px] text-slate-600 leading-relaxed">
            Compare a weekly list upload with a live CRM sync. LinkedIn pauses a list under
            300 people. A late list keeps spend on accounts that already closed.
          </p>
        </div>
        )}

        {/* Segmented Workflow Mode Switch + Reset */}
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Campaign workflow mode"
            className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg"
          >
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_ABM_MODE', mode: 'API_NATIVE' })}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                abmConfig.mode === 'API_NATIVE'
                  ? 'bg-white text-[#0A66C2] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Automated CRM Sync
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_ABM_MODE', mode: 'MANUAL_AGENCY' })}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                abmConfig.mode === 'MANUAL_AGENCY'
                  ? 'bg-white text-red-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Manual Agency (Weekly Lists)
            </button>
          </div>

          <button
            type="button"
            onClick={() => dispatch({ type: 'RESET_ABM' })}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>
      )}

      {showSetup && (
      <section
        aria-label="Simulation parameters"
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-6 items-start">
          {/* Engagement Threshold */}
          <div className="lg:col-span-2 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="engagement-threshold"
                className="font-medium text-slate-700"
              >
                Promotion Threshold (Cold &rarr; Engaged)
              </label>
              <span className="font-mono font-semibold text-[#0A66C2] tabular-nums">
                {abmConfig.engagementThreshold} engagements
              </span>
            </div>
            <input
              id="engagement-threshold"
              type="range"
              min={1}
              max={10}
              step={1}
              value={abmConfig.engagementThreshold}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_ABM_CONFIG',
                  patch: { engagementThreshold: Number(e.target.value) },
                })
              }
              className="w-full sim-slider"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-400 tabular-nums">
              <span>1</span>
              <span>5</span>
              <span>10</span>
            </div>
          </div>

          {/* Monthly Budget */}
          <div className="lg:col-span-2 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="monthly-budget" className="font-medium text-slate-700">
                Monthly LinkedIn Ad Budget
              </label>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                ${abmConfig.monthlyBudget.toLocaleString()}/mo
              </span>
            </div>
            <input
              id="monthly-budget"
              type="range"
              min={5000}
              max={100000}
              step={2500}
              value={abmConfig.monthlyBudget}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_ABM_CONFIG',
                  patch: { monthlyBudget: Number(e.target.value) },
                })
              }
              className="w-full sim-slider"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-400 tabular-nums">
              <span>$5k</span>
              <span>$50k</span>
              <span>$100k</span>
            </div>
          </div>

          {/* Avg Committee Size */}
          <div className="lg:col-span-2 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="committee-size" className="font-medium text-slate-700">
                Avg Buying Committee Size
              </label>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {abmConfig.avgCommitteeSize} members/acct
              </span>
            </div>
            <input
              id="committee-size"
              type="range"
              min={6}
              max={40}
              step={1}
              value={abmConfig.avgCommitteeSize}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_ABM_CONFIG',
                  patch: { avgCommitteeSize: Number(e.target.value) },
                })
              }
              className="w-full sim-slider"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-400 tabular-nums">
              <span>6</span>
              <span>Planning estimate: 70%</span>
              <span>40</span>
            </div>
          </div>
        </div>

        {/* Target Universe Tier Inputs */}
        <div className="mt-5 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs text-slate-600">
            <span className="font-semibold text-slate-800">Target Account Universe:</span>{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {totalConfiguredAccounts} accounts
            </span>{' '}
            <span aria-hidden="true">·</span>{' '}
            <span className="font-mono tabular-nums">
              {(totalConfiguredAccounts * abmConfig.avgCommitteeSize).toLocaleString()} total members
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {(
              [
                { key: 'TIER_1', label: 'Tier 1 ($100k+)' },
                { key: 'TIER_2', label: 'Tier 2 ($50k+)' },
                { key: 'TIER_3', label: 'Tier 3 ($20k+)' },
              ] as const
            ).map((t) => (
              <label
                key={t.key}
                className="flex items-center gap-2 text-xs text-slate-600"
              >
                <span className="whitespace-nowrap">{t.label}</span>
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={abmConfig.tierCounts[t.key]}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_TIER_COUNT',
                      tier: t.key,
                      count: Number(e.target.value) || 0,
                    })
                  }
                  className="w-16 px-2 py-1 font-mono text-xs text-right tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-[#0A66C2] focus:bg-white"
                />
              </label>
            ))}
          </div>
        </div>
      </section>
      )}

      {showAudiences && blockedStages.length > 0 && (
        <div
          role="alert"
          className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="w-5 h-5 text-amber-600 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <div className="text-sm font-semibold text-amber-950">
                Ads paused: {blockedStages.map((s) => s.label).join(', ')} are under LinkedIn’s
                300-person minimum
              </div>
              <p className="text-xs sm:text-sm text-amber-900/85">
                LinkedIn requires at least{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {LINKEDIN_CONSTANTS.MATCHED_AUDIENCE_MIN_MEMBERS}
                </span>{' '}
                matched people before ads can run. The people count is a planning estimate:
                accounts times buying committee times 70%. Add accounts, broaden job titles, or
                combine smaller lists.
              </p>
            </div>
          </div>
          <div className="font-mono text-xs text-amber-800 whitespace-nowrap shrink-0 tabular-nums">
            Minimum: {LINKEDIN_CONSTANTS.MATCHED_AUDIENCE_MIN_MEMBERS} people
          </div>
        </div>
      )}

      {showSetup && abmConfig.mode === 'MANUAL_AGENCY' && (
        <div className="bg-red-50/70 border border-red-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="text-sm font-semibold text-red-950">
                Manual Weekly Spreadsheet Mode — 7-Day Update Delay
              </div>
              <p className="text-xs sm:text-sm text-red-900/85 mt-0.5">
                Account stage changes and closed-deal exclusions wait until your team uploads the
                next weekly list.{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {pendingSyncCount} account{pendingSyncCount === 1 ? '' : 's'}
                </span>{' '}
                currently waiting to update.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => dispatch({ type: 'RUN_MANUAL_CSV_SYNC' })}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Upload Weekly List ({pendingSyncCount})</span>
          </button>
        </div>
      )}

      {showAudiences && (
      <section aria-label="Audience sizes by buying stage">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {stageMetrics.map((stage, idx) => {
            const isBlocked = stage.deliveryStatus === 'DELIVERY_BLOCKED';
            const isSuppressed = stage.state === 'SUPPRESSED';
            const fillPct = Math.min(
              100,
              Math.round(
                (stage.estimatedMatchedMembers /
                  LINKEDIN_CONSTANTS.MATCHED_AUDIENCE_MIN_MEMBERS) *
                  100
              )
            );

            return (
              <div
                key={stage.state}
                className={`relative bg-white rounded-xl border p-5 flex flex-col justify-between transition-colors ${
                  isBlocked
                    ? 'border-amber-300 bg-amber-50/25'
                    : isSuppressed
                      ? 'border-slate-200 bg-slate-50/60'
                      : 'border-slate-200'
                }`}
              >
                <div>
                  {/* Quiet 1-line kicker */}
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono">Stage 0{idx + 1}</span>
                    {idx < 3 && (
                      <ArrowRight
                        className="w-3.5 h-3.5 text-slate-300 hidden xl:block"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <h2 className="mt-1.5 text-base font-semibold text-slate-900">
                    {stage.label}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 leading-snug">
                    {stage.subtitle}
                  </p>

                  {/* Primary Metric Pair */}
                  <div className="mt-5 grid grid-cols-2 gap-3 pt-4 border-t border-slate-100">
                    <div>
                      <div className="text-[11px] text-slate-500">Accounts</div>
                      <div className="mt-0.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                        {stage.accountCount}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">People (planning estimate)</div>
                      <div
                        className={`mt-0.5 font-mono text-2xl font-semibold tabular-nums ${
                          isBlocked ? 'text-amber-700' : 'text-slate-900'
                        }`}
                      >
                        {stage.estimatedMatchedMembers.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  {/* 300-Member Floor Progress Bar */}
                  {(isBlocked || !isSuppressed) && (
                    <div className="mt-4 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                        <span>300 people needed</span>
                        <span>{Math.min(999, fillPct)}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${
                            isBlocked ? 'bg-amber-500' : 'bg-emerald-600'
                          }`}
                          style={{ width: `${fillPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Delivery Status */}
                <div className="mt-5 pt-3 border-t border-slate-100">
                  <AudienceFloorBadge
                    status={stage.deliveryStatus}
                    matchedMembers={stage.estimatedMatchedMembers}
                    deficit={stage.deficitToFloor}
                    exclusion={stage.state === 'SUPPRESSED'}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
      )}

      {showSpend && (
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Wasted Ad Spend: Weekly Spreadsheets vs. Instant CRM Exclusion
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                With manual weekly updates,{' '}
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {wastedSpend.suppressedOrClosedCount} Closed or Disqualified
                </span>{' '}
                accounts keep seeing your ads for an average of{' '}
                <span className="font-mono tabular-nums">
                  {wastedSpend.averageLagDays} days
                </span>{' '}
                after closing. A live CRM sync stops that spend. These dollars are a planning
                estimate. LinkedIn does not report this lag waste.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
              <div>
                <div className="text-xs text-slate-500">Weekly Wasted Spend</div>
                <div className="mt-1 font-mono text-2xl font-semibold text-red-700 tabular-nums">
                  ${wastedSpend.manualWeeklyWaste.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </div>
                <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  During 7-day update gap
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500">Automated Sync Waste</div>
                <div className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
                  $0.00
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Instant ad exclusion
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500">Projected Annual Savings</div>
                <div className="mt-1 font-mono text-2xl font-semibold text-[#0A66C2] tabular-nums">
                  ${Math.round(wastedSpend.manualAnnualWaste).toLocaleString()}
                </div>
                <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  ${wastedSpend.budgetPerAccountMonthly.toFixed(0)}/acct/mo avg
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={spendChartData}
                layout="vertical"
                margin={{ top: 8, right: 24, left: 8, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => `$${v}`}
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={150}
                  tick={{ fontSize: 11, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => [
                    `$${Number(value).toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
                    'Weekly Lag Waste',
                  ]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                    fontFamily: 'IBM Plex Mono',
                  }}
                />
                <Bar dataKey="weeklyWaste" radius={[0, 6, 6, 0]} barSize={26}>
                  {spendChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
      )}

      {showLeads && (
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Try a buying-committee moment
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Record a visit, a Lead Gen Form, or a closed deal and watch the account move.
              A Lead Gen Form is the form a buyer fills in on LinkedIn.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter accounts by stage"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
          >
            {STAGE_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStageFilter(f.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  stageFilter === f.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-200">
          {filteredAccounts.map((acc) => {
            const isPendingCsv =
              acc.pendingManualState && acc.pendingManualState !== acc.state;

            return (
              <div
                key={acc.id}
                className="px-5 sm:px-6 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                {/* Left: Account info & clean unboxed metadata */}
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-semibold text-sm text-slate-900">
                      {acc.name}
                    </span>
                    <span className="text-xs text-slate-500">
                      {acc.industry}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-slate-600">
                      {acc.tier.replace('_', ' ')}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-xs text-slate-700 tabular-nums">
                      ${acc.dealValue.toLocaleString()} Deal Size
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span>
                      Stage:{' '}
                      <strong className="text-slate-800">{STAGE_LABEL[acc.state]}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      30d Interactions:{' '}
                      <strong
                        className={
                          acc.engagements30d >= abmConfig.engagementThreshold
                            ? 'text-[#0A66C2]'
                            : 'text-slate-800'
                        }
                      >
                        {acc.engagements30d}/{abmConfig.engagementThreshold}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      CRM:{' '}
                      {acc.crmStage
                        .toLowerCase()
                        .replaceAll('_', ' ')
                        .replace(/\b\w/g, (letter) => letter.toUpperCase())}
                    </span>
                    {isPendingCsv && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-medium text-red-700">
                          <RefreshCw className="w-3 h-3" aria-hidden="true" />
                          Waiting for the weekly list
                          {acc.pendingManualState
                            ? ` → ${STAGE_LABEL[acc.pendingManualState]}`
                            : ''}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Right: 4 Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={acc.state === 'SUPPRESSED'}
                    onClick={() =>
                      dispatch({ type: 'INCREMENT_ENGAGEMENT', accountId: acc.id })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-[#0A66C2] hover:text-[#0A66C2] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>+1 Interaction</span>
                  </button>

                  <button
                    type="button"
                    disabled={
                      acc.state === 'IN_PIPELINE' || acc.state === 'SUPPRESSED'
                    }
                    onClick={() =>
                      dispatch({ type: 'SUBMIT_LEAD_FORM', accountId: acc.id })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0A66C2] bg-[#0A66C2]/5 border border-[#0A66C2]/25 hover:bg-[#0A66C2]/10 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Lead Form Filled</span>
                  </button>

                  <button
                    type="button"
                    disabled={acc.state === 'SUPPRESSED'}
                    onClick={() =>
                      dispatch({
                        type: 'MARK_CRM_STAGE',
                        accountId: acc.id,
                        stage: 'CLOSED_WON',
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50/70 border border-emerald-200 hover:bg-emerald-100/70 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Deal Won</span>
                  </button>

                  <button
                    type="button"
                    disabled={acc.state === 'SUPPRESSED'}
                    onClick={() =>
                      dispatch({
                        type: 'MARK_CRM_STAGE',
                        accountId: acc.id,
                        stage: 'DISQUALIFIED',
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 hover:border-red-300 hover:text-red-700 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
                  >
                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Disqualified</span>
                  </button>
                </div>
              </div>
            );
          })}

          {filteredAccounts.length === 0 && (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No sample accounts currently in the{' '}
              <span className="font-medium text-slate-700">
                {stageFilter === 'ALL' ? 'selected' : STAGE_LABEL[stageFilter]}
              </span>{' '}
              stage. Try another filter or advance an account from an earlier stage.
            </div>
          )}
        </div>

        {/* Footer legend note */}
        <div className="px-5 sm:px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0A66C2]" aria-hidden="true" />
            <span>
              All actions instantly recalculate your audience reach, 300-person minimum, and
              wasted spend estimate.
            </span>
          </div>
          <span className="font-mono tabular-nums hidden sm:inline">
            Planning estimate: 70% match · LinkedIn minimum: 300 people
          </span>
        </div>
      </section>
      )}
    </div>
  );
}
