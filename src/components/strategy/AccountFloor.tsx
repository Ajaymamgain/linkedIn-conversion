import { useState } from 'react';
import { useSimulation } from '../../context/SimulationContext';
import type { AccountState, TargetAccount } from '../../lib/types';

const STAGE_LABEL: Record<AccountState, string> = {
  COLD: 'Cold',
  ENGAGED: 'Engaged',
  IN_PIPELINE: 'In pipeline',
  SUPPRESSED: 'Closed',
};

const STAGE_RING: Record<AccountState, string> = {
  COLD: 'border-slate-200',
  ENGAGED: 'border-sky-300',
  IN_PIPELINE: 'border-amber-300',
  SUPPRESSED: 'border-rose-300',
};

export function AccountFloor() {
  const { state, dispatch } = useSimulation();
  const [selectedId, setSelectedId] = useState(state.accounts[0]?.id ?? '');
  const selected = state.accounts.find((account) => account.id === selectedId) ?? state.accounts[0];
  const active = state.accounts.filter((account) => account.state !== 'SUPPRESSED').length;

  if (!selected) return null;

  const engagementPct = Math.min(
    100,
    Math.round((selected.engagements30d / Math.max(1, state.abmConfig.engagementThreshold)) * 100)
  );

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Account floor</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Pick an account, then record a visit, a Lead Gen Form, or a closed deal.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">
            {active}/{state.accounts.length} still in market
          </span>
          {state.abmConfig.mode === 'MANUAL_AGENCY' && (
            <button
              type="button"
              onClick={() => dispatch({ type: 'RUN_MANUAL_CSV_SYNC' })}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:border-slate-400"
            >
              Upload weekly list
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {state.accounts.map((account) => (
            <AccountTile
              key={account.id}
              account={account}
              selected={account.id === selected.id}
              onSelect={() => setSelectedId(account.id)}
            />
          ))}
        </div>

        <aside className="xl:col-span-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] text-slate-500">{STAGE_LABEL[selected.state]}</div>
              <h4 className="text-base font-semibold text-slate-900">{selected.name}</h4>
              <p className="text-xs text-slate-500">{selected.industry}</p>
            </div>
            <div className="text-right">
              <div className="text-sm font-semibold tabular-nums text-slate-900">
                ${Math.round(selected.dealValue / 1000)}k
              </div>
              <div className="text-[11px] text-slate-500">Deal size</div>
            </div>
          </div>

          <Meter label="Recent attention" value={engagementPct} caption={`${selected.engagements30d} of ${state.abmConfig.engagementThreshold} engagements to move forward`} />

          {selected.pendingManualState && selected.pendingManualState !== selected.state && (
            <p className="mt-3 text-xs text-rose-700">
              Waiting for the weekly list before this account becomes {STAGE_LABEL[selected.pendingManualState]}.
            </p>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2">
            <DeskButton
              label="Record a visit"
              onClick={() => dispatch({ type: 'INCREMENT_ENGAGEMENT', accountId: selected.id })}
              disabled={selected.state === 'SUPPRESSED'}
            />
            <DeskButton
              label="Lead Gen Form"
              onClick={() => dispatch({ type: 'SUBMIT_LEAD_FORM', accountId: selected.id })}
              disabled={selected.state === 'IN_PIPELINE' || selected.state === 'SUPPRESSED'}
            />
            <DeskButton
              label="Deal won"
              tone="good"
              onClick={() =>
                dispatch({ type: 'MARK_CRM_STAGE', accountId: selected.id, stage: 'CLOSED_WON' })
              }
              disabled={selected.state === 'SUPPRESSED'}
            />
            <DeskButton
              label="Disqualify"
              onClick={() =>
                dispatch({ type: 'MARK_CRM_STAGE', accountId: selected.id, stage: 'DISQUALIFIED' })
              }
              disabled={selected.state === 'SUPPRESSED'}
            />
          </div>
        </aside>
      </div>
    </section>
  );
}

function AccountTile({
  account,
  selected,
  onSelect,
}: {
  account: TargetAccount;
  selected: boolean;
  onSelect: () => void;
}) {
  const initials = account.name
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0])
    .join('');
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`text-left rounded-xl border bg-white p-3 transition-colors ${STAGE_RING[account.state]} ${
        selected ? 'ring-2 ring-slate-900' : 'hover:border-slate-300'
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-700">
          {initials}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-xs font-semibold text-slate-900">{account.name}</span>
          <span className="block text-[11px] text-slate-500">{STAGE_LABEL[account.state]}</span>
        </span>
      </div>
      <div className="mt-2 text-sm font-semibold tabular-nums text-slate-800">
        ${Math.round(account.dealValue / 1000)}k
      </div>
    </button>
  );
}

function Meter({ label, value, caption }: { label: string; value: number; caption: string }) {
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between text-[11px] text-slate-500">
        <span>{label}</span>
        <span className="tabular-nums text-slate-700">{value}%</span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
        <div className="h-full bg-emerald-500" style={{ width: `${value}%` }} />
      </div>
      <p className="mt-1 text-[11px] text-slate-500">{caption}</p>
    </div>
  );
}

function DeskButton({
  label,
  onClick,
  disabled,
  tone = 'neutral',
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: 'neutral' | 'good';
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`px-2 py-2 text-xs font-medium rounded-lg border disabled:opacity-40 ${
        tone === 'good'
          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
          : 'bg-white border-slate-200 text-slate-800 hover:border-slate-300'
      }`}
    >
      {label}
    </button>
  );
}
