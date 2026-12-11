import { useSimulation } from '../../context/SimulationContext';

export function AudienceKinds() {
  const { stageMetrics, state } = useSimulation();
  const accounts = stageMetrics.reduce((sum, stage) => sum + stage.accountCount, 0);
  const people = stageMetrics.reduce((sum, stage) => sum + stage.estimatedMatchedMembers, 0);
  const blocked = stageMetrics.filter((stage) => stage.deliveryStatus === 'DELIVERY_BLOCKED');

  return (
    <div className="grid gap-3 md:grid-cols-3">
      <article className="bg-white border border-slate-200 rounded-xl p-4">
        <h3 className="text-sm font-semibold text-slate-900">Company list</h3>
        <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
          {accounts.toLocaleString()}
        </p>
        <p className="mt-2 text-xs text-slate-600 leading-relaxed">
          The accounts you want to reach. LinkedIn matches them by company name. Ads still need
          enough people inside those companies before a list can run.
        </p>
      </article>
      <article className="bg-white border border-slate-200 rounded-xl p-4">
        <h3 className="text-sm font-semibold text-slate-900">Contact list</h3>
        <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
          {people.toLocaleString()}
        </p>
        <p className="mt-2 text-xs text-slate-600 leading-relaxed">
          Planning estimate of people across every list, including lists that are still too
          small to run. Buying committee of {state.abmConfig.avgCommitteeSize}, times 70%.
          LinkedIn’s rule is separate: a list cannot run, or exclude, until 300 people match.
          {blocked.length > 0
            ? ` ${blocked.length} of these lists are still short of that.`
            : ' Every list in this plan clears that bar.'}
        </p>
      </article>
      <article className="bg-white border border-slate-200 rounded-xl p-4">
        <h3 className="text-sm font-semibold text-slate-900">Website visitors</h3>
        <p className="mt-1 text-2xl font-semibold text-slate-900">300 to start</p>
        <p className="mt-2 text-xs text-slate-600 leading-relaxed">
          Retargeting is its own list, filled by people who visit the pages you choose. LinkedIn
          will not run it until 300 visitors match. This plan does not count your site traffic.
        </p>
      </article>
    </div>
  );
}
