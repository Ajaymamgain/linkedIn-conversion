import {
  AlertTriangle,
  CheckCircle2,
  GitMerge,
  XCircle,
} from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { CAPI_PRESETS } from '../../lib/mockData';
import {
  CONVERSION_TYPE_META,
  EXTENDED_LOOKBACK_CONVERSION_TYPES,
  STANDARD_LOOKBACK_CONVERSION_TYPES,
} from '../../lib/engine/constants';
import type { CapiVerdict, ConversionType } from '../../lib/types';
import { TimelineVisualizer } from '../shared/TimelineVisualizer';
import { SignalHealthScorecard } from '../shared/SignalHealthScorecard';

const VERDICT_META: Record<
  CapiVerdict,
  {
    headline: string;
    shortTag: string;
    containerClass: string;
    titleClass: string;
    icon: typeof CheckCircle2;
  }
> = {
  ATTRIBUTED: {
    headline: 'Credited to LinkedIn — Deal Matched Successfully',
    shortTag: 'Attributed',
    containerClass: 'bg-emerald-50/70 border-emerald-200',
    titleClass: 'text-emerald-900',
    icon: CheckCircle2,
  },
  DEDUPLICATED_BY_INSIGHT_TAG: {
    headline: 'Double-Counting Prevented Automatically',
    shortTag: 'Deduplicated',
    containerClass: 'bg-sky-50/70 border-sky-200',
    titleClass: 'text-sky-950',
    icon: GitMerge,
  },
  DROPPED_LOW_MATCH: {
    headline: 'Low Match Warning — Most Deals Go Uncredited',
    shortTag: 'Low Match Rate',
    containerClass: 'bg-amber-50/80 border-amber-200',
    titleClass: 'text-amber-950',
    icon: AlertTriangle,
  },
  REJECTED_90D_UPLOAD_LIMIT: {
    headline: 'Rejected — Uploaded Past LinkedIn’s 90-Day Limit',
    shortTag: 'Upload Too Late',
    containerClass: 'bg-red-50/80 border-red-200',
    titleClass: 'text-red-950',
    icon: XCircle,
  },
  OUTSIDE_LOOKBACK_WINDOW: {
    headline: 'Missed — Closed Outside LinkedIn’s Tracking Window',
    shortTag: 'Window Expired',
    containerClass: 'bg-red-50/80 border-red-200',
    titleClass: 'text-red-950',
    icon: XCircle,
  },
};

export function Tab2CapiAttribution() {
  const { state, dispatch, capiResult } = useSimulation();
  const { capiInput, activePresetId } = state;

  const verdictStyle = VERDICT_META[capiResult.status];
  const VerdictIcon = verdictStyle.icon;

  const activeSignals = [
    {
      label: 'LinkedIn Click ID',
      active: capiResult.liFatIdUsable,
      statusText: capiResult.liFatIdUsable
        ? capiResult.cookieExpired
          ? 'Active via 1-year CRM backup'
          : 'Active within 30-day cookie window'
        : capiInput.hasLiFatId && capiResult.cookieExpired
          ? 'Expired on Day 30 (not saved in CRM)'
          : 'Not connected',
      impact: '~96% match',
    },
    {
      label: 'LinkedIn Lead Gen Form',
      active: capiInput.hasLeadUrn,
      statusText: capiInput.hasLeadUrn
        ? 'Connected directly from LinkedIn form'
        : 'Not connected',
      impact: '~98% match',
    },
    {
      label: 'Personal Email Address',
      active: capiInput.hasPersonalEmail,
      statusText: capiInput.hasPersonalEmail
        ? 'Included (privacy-encrypted)'
        : 'Not included',
      impact: '~82% match',
    },
    {
      label: 'Work Email Address',
      active: capiInput.hasWorkEmail,
      statusText: capiInput.hasWorkEmail
        ? 'Included (limited LinkedIn overlap)'
        : 'Not included',
      impact: '~25% match',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-5 border-b border-slate-200 max-w-3xl">
        <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900">
          02. Deal Attribution &amp; Tracking Windows
        </h2>
        <p className="mt-1.5 text-sm sm:text-[15px] text-slate-600 leading-relaxed">
          Enterprise deals often take months to close while browser cookies disappear after 30
          days. Test how your sales cycle, CRM sync speed, and buyer contact details decide
          whether LinkedIn credits your marketing campaigns.
        </p>
      </div>

      {/* One-Click B2B Preset Scenarios */}
      <section aria-label="B2B preset scenarios" className="space-y-2.5">
        <div className="text-xs font-semibold text-slate-700">
          Common Real-World Scenarios
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {CAPI_PRESETS.map((preset) => {
            const isSelected = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  dispatch({ type: 'SELECT_CAPI_PRESET', presetId: preset.id })
                }
                className={`text-left p-3 rounded-lg border transition-colors ${
                  isSelected
                    ? 'bg-[#0A66C2]/5 border-[#0A66C2] text-slate-900'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                <div
                  className={`text-xs font-semibold truncate ${
                    isSelected ? 'text-[#0A66C2]' : 'text-slate-900'
                  }`}
                >
                  {preset.shortLabel}
                </div>
                <p className="mt-1 text-[11px] text-slate-500 line-clamp-2 leading-snug">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Interactive Horizontal Timeline */}
      <TimelineVisualizer input={capiInput} result={capiResult} />

      {/* Main Two-Zone Split: Controls Deck (Left) vs Verdict + Health + Connected Signals (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Parameter Controls */}
        <section
          aria-label="Attribution test parameters"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6"
        >
          <h3 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
            Deal Timing &amp; Buyer Data
          </h3>

          {/* Conversion Day Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="capi-day-slider" className="font-medium text-slate-700">
                Days From First Ad Click to Deal Milestone
              </label>
              <span className="font-mono font-semibold text-[#0A66C2] tabular-nums">
                Day {capiInput.daysSinceTouchpoint}
              </span>
            </div>
            <input
              id="capi-day-slider"
              type="range"
              min={0}
              max={400}
              step={1}
              value={capiInput.daysSinceTouchpoint}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_CAPI_INPUT',
                  patch: { daysSinceTouchpoint: Number(e.target.value) },
                })
              }
              className="w-full sim-slider"
            />
            <div className="flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
              <span>Day 0</span>
              <span>30d</span>
              <span>180d</span>
              <span>365d</span>
              <span>400d</span>
            </div>
          </div>

          {/* Upload Lag Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="capi-lag-slider" className="font-medium text-slate-700">
                CRM Upload Delay (After Deal Milestone)
              </label>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  capiInput.uploadLagDays > 90 ? 'text-red-700' : 'text-slate-900'
                }`}
              >
                {capiInput.uploadLagDays} days
              </span>
            </div>
            <input
              id="capi-lag-slider"
              type="range"
              min={0}
              max={120}
              step={1}
              value={capiInput.uploadLagDays}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_CAPI_INPUT',
                  patch: { uploadLagDays: Number(e.target.value) },
                })
              }
              className="w-full sim-slider"
            />
            <div className="flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
              <span>Same Day</span>
              <span>30d</span>
              <span className="text-red-600 font-medium">90d Limit</span>
              <span>120d</span>
            </div>
          </div>

          {/* Milestone Type & Deal Value */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div className="space-y-1.5">
              <label
                htmlFor="conversion-type"
                className="block text-xs font-medium text-slate-700"
              >
                Conversion Goal
              </label>
              <select
                id="conversion-type"
                value={capiInput.conversionType}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_CAPI_INPUT',
                    patch: { conversionType: e.target.value as ConversionType },
                  })
                }
                className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0A66C2] focus:bg-white"
              >
                <optgroup label="Sales & Pipeline Goals (365-Day Window)">
                  {EXTENDED_LOOKBACK_CONVERSION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {CONVERSION_TYPE_META[t].label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Website Activity Goals (180-Day Window)">
                  {STANDARD_LOOKBACK_CONVERSION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {CONVERSION_TYPE_META[t].label}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="conversion-value"
                className="block text-xs font-medium text-slate-700"
              >
                Deal Value (USD)
              </label>
              <input
                id="conversion-value"
                type="number"
                min={0}
                step={500}
                value={capiInput.conversionValue}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_CAPI_INPUT',
                    patch: { conversionValue: Math.max(0, Number(e.target.value) || 0) },
                  })
                }
                className="w-full px-3 py-2 font-mono text-xs tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0A66C2] focus:bg-white"
              />
            </div>
          </div>

          {/* Buyer Data Shared with LinkedIn */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">
                Buyer Data Sent to LinkedIn
              </span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                Est. ~{capiResult.estimatedMatchProbability}% match
              </span>
            </div>

            <div className="space-y-2.5">
              {/* Click ID */}
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={capiInput.hasLiFatId}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_CAPI_INPUT',
                      patch: { hasLiFatId: e.target.checked },
                    })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
                />
                <span className="text-xs text-slate-700 leading-snug">
                  <strong className="text-slate-900">LinkedIn Click ID</strong>
                  <span className="block text-[11px] text-slate-500">
                    Browser cookie lasts 30 days · ~96% match accuracy while valid
                  </span>
                </span>
              </label>

              {/* Sub-toggle: Saved inside CRM */}
              {capiInput.hasLiFatId && (
                <label className="ml-6 flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={capiInput.crmCachedLiFatId}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_CAPI_INPUT',
                        patch: { crmCachedLiFatId: e.target.checked },
                      })
                    }
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
                  />
                  <span className="text-xs text-slate-700 leading-snug">
                    <strong className="text-slate-900">
                      Saved in Your CRM (1-Year Lifespan)
                    </strong>
                    <span className="block text-[11px] text-slate-500">
                      Extends click tracking from 30 days to 365 days across long B2B cycles.
                      {capiResult.cookieExpired && !capiInput.crmCachedLiFatId && (
                        <span className="block text-red-700 font-medium mt-0.5">
                          Cookie expired on Day 30 — click ID was lost.
                        </span>
                      )}
                    </span>
                  </span>
                </label>
              )}

              {/* Lead Gen Form ID */}
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={capiInput.hasLeadUrn}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_CAPI_INPUT',
                      patch: { hasLeadUrn: e.target.checked },
                    })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
                />
                <span className="text-xs text-slate-700 leading-snug">
                  <strong className="text-slate-900">LinkedIn Lead Gen Form ID</strong>
                  <span className="block text-[11px] text-slate-500">
                    Matches ~98% of buyers directly without relying on browser cookies
                  </span>
                </span>
              </label>

              {/* Work Email */}
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={capiInput.hasWorkEmail}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_CAPI_INPUT',
                      patch: { hasWorkEmail: e.target.checked },
                    })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
                />
                <span className="text-xs text-slate-700 leading-snug">
                  <strong className="text-slate-900">Work Email Address</strong>
                  <span className="block text-[11px] text-slate-500">
                    Standalone ~25% match — most executives register LinkedIn with personal email
                  </span>
                </span>
              </label>

              {/* Personal Email */}
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={capiInput.hasPersonalEmail}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_CAPI_INPUT',
                      patch: { hasPersonalEmail: e.target.checked },
                    })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
                />
                <span className="text-xs text-slate-700 leading-snug">
                  <strong className="text-slate-900">Personal Email Address</strong>
                  <span className="block text-[11px] text-slate-500">
                    High overlap with LinkedIn member profiles (~82% match)
                  </span>
                </span>
              </label>

              {/* Phone & Name pair */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={capiInput.hasPhoneNumber}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_CAPI_INPUT',
                        patch: { hasPhoneNumber: e.target.checked },
                      })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
                  />
                  <span>Phone Number</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={capiInput.hasFirstLastName}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_CAPI_INPUT',
                        patch: { hasFirstLastName: e.target.checked },
                      })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
                  />
                  <span>First &amp; Last Name</span>
                </label>
              </div>
            </div>
          </div>

          {/* Double-Counting Protection */}
          <div className="pt-4 border-t border-slate-100">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={capiInput.insightTagFiredSameEventId}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_CAPI_INPUT',
                    patch: { insightTagFiredSameEventId: e.target.checked },
                  })
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
              />
              <span className="text-xs text-slate-700 leading-snug">
                <strong className="text-slate-900">
                  Test Double-Counting Protection (Website Tag + CRM Sync)
                </strong>
                <span className="block text-[11px] text-slate-500">
                  See how LinkedIn avoids counting the same lead twice when both your website tag
                  and CRM report it.
                </span>
              </span>
            </label>
          </div>
        </section>

        {/* Right Zone: Live Verdict, Health Score & Plain-English Signal Summary */}
        <section className="lg:col-span-7 space-y-5">
          {/* Status Verdict Card */}
          <div className={`border rounded-xl p-5 space-y-3 ${verdictStyle.containerClass}`}>
            <div className="flex items-start gap-2.5">
              <VerdictIcon
                className={`w-5 h-5 shrink-0 mt-0.5 ${verdictStyle.titleClass}`}
                aria-hidden="true"
              />
              <div>
                <div className={`text-sm sm:text-base font-bold ${verdictStyle.titleClass}`}>
                  {verdictStyle.headline}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-xs text-slate-600 tabular-nums">
                  <span>{verdictStyle.shortTag}</span>
                  <span aria-hidden="true">·</span>
                  <span>Est. Match ~{capiResult.estimatedMatchProbability}%</span>
                  <span aria-hidden="true">·</span>
                  <span>${capiInput.conversionValue.toLocaleString()} Deal</span>
                </div>
              </div>
            </div>

            <ul className="space-y-1.5 pl-7 text-xs sm:text-sm text-slate-700 list-disc">
              {capiResult.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>

            <div className="pt-3 border-t border-black/5 text-xs text-slate-800">
              <span className="font-semibold">Recommended Action:</span>{' '}
              {capiResult.remediationAdvice}
            </div>
          </div>

          {/* Attribution Health Scorecard */}
          <SignalHealthScorecard
            score={capiResult.signalHealthScore}
            matchProbability={capiResult.estimatedMatchProbability}
            factors={capiResult.healthFactors}
          />

          {/* Executive Summary of Connected Buyer Signals (Replaces raw JSON payload) */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Active Buyer Matching Signals
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  All customer contact details are privacy-encrypted before matching to LinkedIn
                  member profiles.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-600 tabular-nums shrink-0">
                {activeSignals.filter((s) => s.active).length}/4 active
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {activeSignals.map((sig) => (
                <div
                  key={sig.label}
                  className="px-5 py-3 flex items-center justify-between gap-4 text-xs"
                >
                  <div className="flex items-start gap-2.5">
                    {sig.active ? (
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <XCircle
                        className="w-4 h-4 text-slate-300 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    <div>
                      <div className="font-medium text-slate-900">{sig.label}</div>
                      <div className="text-slate-500 mt-0.5">{sig.statusText}</div>
                    </div>
                  </div>
                  <span className="font-mono text-slate-600 tabular-nums shrink-0">
                    {sig.impact}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
