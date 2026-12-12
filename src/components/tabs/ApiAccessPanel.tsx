import { useMemo } from 'react';
import { useSimulation } from '../../context/SimulationContext';
import {
  ACCESS_CALLS,
  DEVELOPER_APP_ID,
  PRODUCT_ACCESS,
  planAccessCall,
  type AccessCallId,
} from '../../lib/engine/apiAccess';
import { IMPRESSION_CAP_LOOP } from '../../lib/impressionCap';

export function ApiAccessPanel() {
  const { state, dispatch } = useSimulation();
  const steps = useMemo(() => {
    const grouped = new Map<string, typeof ACCESS_CALLS>();
    for (const call of ACCESS_CALLS) {
      const list = grouped.get(call.step) ?? [];
      list.push(call);
      grouped.set(call.step, list);
    }
    return [...grouped.entries()];
  }, []);

  const run = (callId: AccessCallId) => {
    dispatch({ type: 'RUN_ACCESS_CALL', callId });
  };

  return (
    <div className="space-y-8">
      <div className="max-w-3xl">
        <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900">
          Your API access
        </h2>
        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
          Developer application <span className="font-mono">{DEVELOPER_APP_ID}</span>. Every
          request below is a dry run of what this app can do at its current product tiers.
          Nothing is sent to LinkedIn.
        </p>
        <article className="mt-4 bg-white border border-slate-200 rounded-xl p-4">
          <h3 className="text-sm font-semibold text-slate-900">Impression cap loop</h3>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">{IMPRESSION_CAP_LOOP}</p>
        </article>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {PRODUCT_ACCESS.map((product) => (
          <article key={product.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900">{product.product}</h3>
              <span className="shrink-0 text-[11px] font-semibold text-[#0A66C2] bg-sky-50 border border-sky-100 rounded-full px-2 py-0.5">
                {product.tier}
              </span>
            </div>
            <p className="text-[11px] font-mono text-slate-500 break-all">{product.scopes.join(' · ')}</p>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">Unlocks</p>
              <ul className="mt-1 space-y-1 text-xs text-slate-700">
                {product.unlocks.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">Limits</p>
              <ul className="mt-1 space-y-1 text-xs text-slate-700">
                {product.limits.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <a
              href={product.docsUrl}
              className="inline-block text-[11px] text-[#0A66C2] hover:underline"
              target="_blank"
              rel="noreferrer"
            >
              Official docs
            </a>
          </article>
        ))}
      </div>

      <div className="space-y-5">
        <h3 className="text-lg font-semibold text-slate-900">ABM strategy on this access</h3>
        <p className="text-sm text-slate-600 max-w-3xl">
          Build audiences, sponsor content, capture leads, send conversions, report, then
          research competitors. A red status means this tier or product refuses the call, and
          the response says why.
        </p>
        {steps.map(([step, calls]) => (
          <section key={step} className="space-y-3">
            <h4 className="text-sm font-semibold text-slate-900">{step}</h4>
            <div className="grid gap-3 lg:grid-cols-2">
              {calls.map((call) => {
                const plan = planAccessCall(call.id, {
                  activeWriteAccounts: state.activeWriteAccounts,
                  testAdAccountsCreated: state.testAdAccountsCreated,
                  dmpSegmentCount: state.dmpSegmentCount,
                  capiInput: state.capiInput,
                });
                const blocked = plan.traces.some((trace) => trace.policyStatus === 'BLOCKED');
                return (
                  <article key={call.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <h5 className="text-sm font-medium text-slate-900">{call.label}</h5>
                      <span
                        className={`shrink-0 text-[11px] font-semibold rounded-full px-2 py-0.5 ${
                          blocked
                            ? 'text-amber-800 bg-amber-50 border border-amber-200'
                            : 'text-emerald-800 bg-emerald-50 border border-emerald-200'
                        }`}
                      >
                        {blocked ? 'Blocked' : 'Allowed'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{plan.traces[0]?.summary}</p>
                    <details className="text-[11px]">
                      <summary className="cursor-pointer text-slate-500">Request and response</summary>
                      <div className="mt-2 space-y-2">
                        {plan.traces.map((trace) => (
                          <pre
                            key={`${trace.method}-${trace.endpoint}`}
                            className="font-mono text-slate-700 bg-slate-50 rounded-lg p-3 overflow-x-auto"
                          >
                            {JSON.stringify(
                              {
                                request: {
                                  method: trace.method,
                                  endpoint: trace.endpoint,
                                  body: trace.payload,
                                },
                                response: { httpStatus: trace.httpStatus, body: trace.response },
                              },
                              null,
                              2
                            )}
                          </pre>
                        ))}
                      </div>
                    </details>
                    <button
                      type="button"
                      onClick={() => run(call.id)}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0A66C2] rounded-lg hover:bg-[#004182]"
                    >
                      Log this dry run
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
