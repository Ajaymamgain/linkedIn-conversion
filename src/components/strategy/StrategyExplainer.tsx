import { GLOSSARY, GLOSSARY_ORDER } from '../../lib/glossary';
import { Term } from '../shared/Term';

const PROBLEMS = [
  {
    title: 'Spend on non-buyers',
    body: 'A broad LinkedIn audience includes companies that will never buy. An ICP and a target account list are how you stop paying for them.',
  },
  {
    title: 'A committee, not a lead',
    body: 'One account holds many people who influence the deal. Reaching a single click understates the account you are actually trying to move.',
  },
  {
    title: 'A cycle longer than a cookie',
    body: 'The click cookie lasts 30 days. A B2B deal often takes longer. Without a stored click ID and a credit window that fits the cycle, the close never shows up.',
  },
  {
    title: 'Attribution that breaks in the file',
    body: 'A weekly upload leaves closed accounts in market, and a file older than 90 days is rejected outright. The CRM and LinkedIn disagree about what happened.',
  },
];

export function StrategyExplainer() {
  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-5">
      <div className="max-w-3xl">
        <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-slate-500">The strategy</p>
        <h2 className="mt-1 text-2xl sm:text-[28px] font-semibold tracking-[-0.03em] text-slate-900">
          LinkedIn ABM, closed back to the CRM
        </h2>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          This is a teaching simulator. You advertise to a <Term id="tal">named account list</Term>, then send
          CRM outcomes back through a <Term id="capi">connector or integration</Term> so a closed deal can be{' '}
          <Term id="window">credited</Term> inside a window you set. Nothing on this page is sent to LinkedIn.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <article className="rounded-xl border border-slate-200 p-4">
          <h3 className="text-sm font-semibold text-slate-900">What it is</h3>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            Account-based ads on LinkedIn, aimed at the companies you already know you want, with the audience and the
            credit rules kept in step with the CRM. The funnel below is the account story. The spend chain is the monthly math.
          </p>
        </article>
        <article className="rounded-xl border border-slate-200 p-4">
          <h3 className="text-sm font-semibold text-slate-900">Why marketers use it</h3>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            Most of the waste is structural. The wrong companies stay in the buy, the buying committee is larger than the
            click, the sales cycle outlasts the default window, and a late or weekly file breaks the report you show finance.
          </p>
        </article>
        <article className="rounded-xl border border-slate-200 p-4">
          <h3 className="text-sm font-semibold text-slate-900">What you can change here</h3>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            Budget, list size, committee, sync, upload lag, and the credit window re-route the funnel. CPM, CTR, and the
            form rate are benchmarks you can drag. They are estimates. The 300-member floor and the 90-day cutoff are rules.
          </p>
        </article>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-slate-900">The problems it is built to solve</h3>
        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {PROBLEMS.map((problem) => (
            <article key={problem.title} className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <h4 className="text-xs font-semibold text-slate-900">{problem.title}</h4>
              <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">{problem.body}</p>
            </article>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-slate-900">The pieces, in plain language</h3>
        <p className="mt-1 text-[11px] text-slate-500">
          Tap a term anywhere in the planner for the same definition. A “LinkedIn rule” is a platform constraint. The rest are planning definitions.
        </p>
        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {GLOSSARY_ORDER.map((id) => {
            const entry = GLOSSARY[id];
            return (
              <article key={id} className="rounded-xl border border-slate-200 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold text-slate-900">{entry.label}</h4>
                  <span className={`text-[10px] uppercase tracking-wide ${entry.kind === 'rule' ? 'text-amber-700' : 'text-slate-400'}`}>
                    {entry.kind === 'rule' ? 'Rule' : 'Definition'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">{entry.definition}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
