import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { LINKEDIN_CONSTANTS } from '../../lib/engine/constants';

export function Tab4ExecutionTrace() {
  const { state, dispatch } = useSimulation();
  const [openId, setOpenId] = useState<string | null>(state.traceEvents[0]?.id ?? null);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="max-w-3xl">
          <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900">
            04. API trace
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            Every row is a dry run. Paths, headers, and bodies follow the Marketing API as of
            version {LINKEDIN_CONSTANTS.API_VERSIONING_HEADER}. Rows marked simulator are local
            math and are not LinkedIn requests. HTTP 429 means the daily application or member
            quota is exhausted and resets at midnight UTC. The error body is carried in
            X-RestLi-Error-Response. LinkedIn does not publish a Retry-After for that quota.
          </p>
        </div>
        <button
          type="button"
          onClick={() => dispatch({ type: 'CLEAR_TRACE_LOG' })}
          className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:border-slate-400"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          Clear log
        </button>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-3 text-xs">
          <label htmlFor="write-accounts" className="font-medium text-slate-700">
            Ad accounts this Development-tier app would edit
          </label>
          <span className="font-mono tabular-nums text-slate-900">
            {state.activeWriteAccounts} / {LINKEDIN_CONSTANTS.DEV_TIER_WRITE_ACCOUNT_LIMIT} edit cap
          </span>
        </div>
        <input
          id="write-accounts"
          type="range"
          min={1}
          max={10}
          step={1}
          value={state.activeWriteAccounts}
          onChange={(e) =>
            dispatch({ type: 'SET_WRITE_ACCOUNTS', count: Number(e.target.value) })
          }
          className="w-full sim-slider"
        />
        <p className="text-[11px] text-slate-500 leading-snug">
          Advertising API Development tier can edit up to 5 ad accounts you administer and can
          create 1 test ad account. Reads, including ad analytics, stay available. Matched
          Audiences, Lead Sync, and Conversions use their own products and are not cut off by
          this slider. Move it above 5 and the next creative or campaign edit is refused.
        </p>
      </section>

      <div className="space-y-2">
        {state.traceEvents.length === 0 && (
          <p className="text-sm text-slate-500">The log is empty. Run an action above to record one.</p>
        )}
        {state.traceEvents.map((event) => {
          const open = openId === event.id;
          return (
            <article key={event.id} className="bg-white border border-slate-200 rounded-xl">
              <button
                type="button"
                onClick={() => setOpenId(open ? null : event.id)}
                className="w-full text-left px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4"
              >
                <span className="font-mono text-[11px] text-slate-500 shrink-0">
                  {event.timestamp.slice(11, 19)}Z
                </span>
                <span className="text-[11px] font-semibold tracking-wide text-[#0A66C2] shrink-0">
                  {event.apiProduct}
                </span>
                <span className="font-mono text-xs text-slate-800">
                  {event.method} {event.endpoint}
                </span>
                <span className="sm:ml-auto flex items-center gap-2 text-[11px] font-mono shrink-0">
                  <span>{event.dryRun ? 'DRY_RUN' : 'LIVE'}</span>
                  <span>{event.httpStatus}</span>
                  <span className={event.policyStatus === 'PASS' ? 'text-emerald-700' : 'text-amber-700'}>
                    {event.policyStatus}
                  </span>
                </span>
              </button>
              {open && (
                <div className="px-4 pb-4 space-y-2 border-t border-slate-100">
                  <p className="pt-3 text-sm text-slate-700">{event.summary}</p>
                  <pre className="text-[11px] font-mono text-slate-700 overflow-x-auto bg-slate-50 rounded-lg p-3">
                    {JSON.stringify(
                      {
                        request: { headers: event.headers, body: event.payload },
                        response: event.response ?? { note: 'No response body modeled for this row.' },
                      },
                      null,
                      2
                    )}
                  </pre>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
