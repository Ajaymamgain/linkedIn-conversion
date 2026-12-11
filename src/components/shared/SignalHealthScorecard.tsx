import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import type { SignalHealthFactor } from '../../lib/types';

interface SignalHealthScorecardProps {
  score: number;
  matchProbability: number;
  factors: SignalHealthFactor[];
}

export function SignalHealthScorecard({
  score,
  matchProbability,
  factors,
}: SignalHealthScorecardProps) {
  const toneColor =
    score >= 75
      ? 'text-emerald-700'
      : score >= 45
        ? 'text-amber-700'
        : 'text-red-700';

  const barColor =
    score >= 75
      ? 'bg-emerald-600'
      : score >= 45
        ? 'bg-amber-500'
        : 'bg-red-600';

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            How ready this deal is to match
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            A planning estimate from identifier coverage and upload lag. LinkedIn does not
            return this score.
          </p>
        </div>

        <div className="text-right shrink-0">
          <div className={`font-mono text-2xl font-bold tabular-nums ${toneColor}`}>
            {score}
            <span className="text-sm font-normal text-slate-400">/100</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 tabular-nums">
            Simulator match est. ~{matchProbability}%
          </div>
        </div>
      </div>

      {/* Overall health meter */}
      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-200 ${barColor}`}
          style={{ width: `${Math.max(4, score)}%` }}
        />
      </div>

      {/* Factor breakdown */}
      <div className="divide-y divide-slate-100 pt-1">
        {factors.map((factor) => (
          <div key={factor.label} className="py-2.5 first:pt-1 last:pb-0">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 font-medium text-slate-800">
                {factor.status === 'GOOD' && (
                  <CheckCircle2
                    className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                    aria-hidden="true"
                  />
                )}
                {factor.status === 'WARN' && (
                  <AlertTriangle
                    className="w-3.5 h-3.5 text-amber-600 shrink-0"
                    aria-hidden="true"
                  />
                )}
                {factor.status === 'CRITICAL' && (
                  <XCircle
                    className="w-3.5 h-3.5 text-red-600 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>{factor.label}</span>
              </div>
              <span className="font-mono text-slate-600 tabular-nums shrink-0">
                {factor.points}/{factor.maxPoints}
              </span>
            </div>
            <p className="mt-1 pl-5 text-xs text-slate-500 leading-snug">
              {factor.detail}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
