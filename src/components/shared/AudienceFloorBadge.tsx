import { AlertTriangle, CheckCircle2, ShieldOff } from 'lucide-react';
import type { StageMetrics } from '../../lib/types';

interface AudienceFloorBadgeProps {
  status: StageMetrics['deliveryStatus'];
  matchedMembers: number;
  deficit: number;
  exclusion?: boolean;
}

export function AudienceFloorBadge({
  status,
  matchedMembers,
  deficit,
  exclusion = false,
}: AudienceFloorBadgeProps) {
  if (status === 'EXCLUDED') {
    return (
      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
        <ShieldOff className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
        <span>Large enough to exclude these accounts</span>
      </div>
    );
  }

  if (status === 'DELIVERY_BLOCKED') {
    return (
      <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700">
        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
        <span className="tabular-nums">
          {exclusion
            ? `Too small to exclude · add ${deficit.toLocaleString()} people`
            : `Too small to run · add ${deficit.toLocaleString()} people`}
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
      <span className="tabular-nums">
        Ready to run ({matchedMembers.toLocaleString()} people)
      </span>
    </div>
  );
}
