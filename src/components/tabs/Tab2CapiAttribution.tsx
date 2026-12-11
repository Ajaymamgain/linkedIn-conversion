import {
  AlertTriangle,
  CheckCircle2,
  GitMerge,
  XCircle,
} from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { useDeveloperView } from '../../context/DeveloperView';
import { explainAttribution } from '../../lib/strategyBrief';
import { CAPI_PRESETS } from '../../lib/mockData';
import {
  CONVERSION_TYPE_META,
  EXTENDED_WINDOW_CONVERSION_TYPES,
  IDENTIFIER_EXAMPLES,
  LINKEDIN_CONSTANTS,
  STANDARD_WINDOW_CONVERSION_TYPES,
  allowedPostClickWindows,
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
    headline: 'LinkedIn can credit this deal',
    shortTag: 'Credited',
    containerClass: 'bg-emerald-50/70 border-emerald-200',
    titleClass: 'text-emerald-900',
    icon: CheckCircle2,
  },
  ACCEPTED_DEDUPLICATED: {
    headline: 'Counted once',
    shortTag: 'Counted once',
    containerClass: 'bg-sky-50/70 border-sky-200',
    titleClass: 'text-sky-950',
    icon: GitMerge,
  },
  ACCEPTED_LOW_MATCH: {
    headline: 'Saved, and few of these buyers are likely to match',
    shortTag: 'Low match estimate',
    containerClass: 'bg-amber-50/80 border-amber-200',
    titleClass: 'text-amber-950',
    icon: AlertTriangle,
  },
  REJECTED_90D_UPLOAD_LIMIT: {
    headline: 'This deal will not be credited',
    shortTag: 'Upload too late',
    containerClass: 'bg-red-50/80 border-red-200',
    titleClass: 'text-red-950',
    icon: XCircle,
  },
  ACCEPTED_OUTSIDE_WINDOW: {
    headline: 'Saved, but outside the credit window',
    shortTag: 'Outside the credit window',
    containerClass: 'bg-amber-50/80 border-amber-200',
    titleClass: 'text-amber-950',
    icon: AlertTriangle,
  },
};

export function Tab2CapiAttribution({ embedded = false }: { embedded?: boolean } = {}) {
  const { state, dispatch, capiResult } = useSimulation();
  const developerView = useDeveloperView();
  const { capiInput, activePresetId } = state;
  const plainVerdict = explainAttribution(capiInput, capiResult);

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
      impact: 'Planning estimate ~96%',
    },
    {
      label: 'LinkedIn Lead Gen Form',
      active: capiInput.hasLeadUrn,
      statusText: capiInput.hasLeadUrn
        ? 'Connected directly from LinkedIn form'
        : 'Not connected',
      impact: 'Planning estimate ~98%',
    },
    {
      label: 'Personal Email Address',
      active: capiInput.hasPersonalEmail,
      statusText: capiInput.hasPersonalEmail
        ? 'Included (privacy-encrypted)'
        : 'Not included',
      impact: 'Planning estimate ~82%',
    },
    {
      label: 'Work Email Address',
      active: capiInput.hasWorkEmail,
      statusText: capiInput.hasWorkEmail
        ? 'Included (limited LinkedIn overlap)'
        : 'Not included',
      impact: 'Planning estimate ~25%',
    },
  ];

  return (
    <div className="space-y-6">
      {!embedded && (
      <div className="pb-5 border-b border-slate-200 max-w-3xl">
        <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900">
          Credit for closed deals
        </h2>
        <p className="mt-1.5 text-sm sm:text-[15px] text-slate-600 leading-relaxed">
          Enterprise deals often take months to close while the LinkedIn click cookie lasts 30
          days. The credit window is a setting you choose. LinkedIn starts it at 30 days.
        </p>
      </div>
      )}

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
                Milestone you want credit for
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
                <optgroup label="Credit window can be 180 or 365 days">
                  {EXTENDED_WINDOW_CONVERSION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {CONVERSION_TYPE_META[t].label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Credit window stops at 90 days">
                  {STANDARD_WINDOW_CONVERSION_TYPES.map((t) => (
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

          <div className="space-y-1.5">
            <label htmlFor="post-click-window" className="block text-xs font-medium text-slate-700">
              How long after the click can this milestone still get credit?
            </label>
            <select
              id="post-click-window"
              value={capiInput.postClickAttributionWindowDays}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_CAPI_INPUT',
                  patch: { postClickAttributionWindowDays: Number(e.target.value) },
                })
              }
              className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0A66C2] focus:bg-white"
            >
              {allowedPostClickWindows(capiInput.conversionType).map((days) => (
                <option key={days} value={days}>
                  {days} days{days === LINKEDIN_CONSTANTS.DEFAULT_POST_CLICK_WINDOW_DAYS ? ' (LinkedIn default)' : ''}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 leading-snug">
              This is a LinkedIn rule you set for the milestone. LinkedIn starts the credit
              window at 30 days. 180 and 365 days are available only for some milestones,
              including a qualified lead and a purchase. An upload older than 90 days is
              rejected no matter which window you pick.
            </p>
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
                    Cookie lasts 30 days. About 96% is a planning estimate, not a LinkedIn rate.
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
                      Saved in your CRM
                    </strong>
                    <span className="block text-[11px] text-slate-500">
                      LinkedIn’s click cookie lasts 30 days. If you save the click ID in the CRM, LinkedIn can still match it for a year. That saved ID is separate from the credit window, which starts at 30 days.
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
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
                  <span>{verdictStyle.shortTag}</span>
                  <span aria-hidden="true">·</span>
                  <span>Planning estimate ~{capiResult.estimatedMatchProbability}% match</span>
                  <span aria-hidden="true">·</span>
                  <span>${capiInput.conversionValue.toLocaleString()} deal</span>
                </div>
              </div>
            </div>

            {developerView ? (
              <ul className="space-y-1.5 pl-7 text-xs sm:text-sm text-slate-700 list-disc">
                {capiResult.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{plainVerdict.detail}</p>
            )}

            <div className="pt-3 border-t border-black/5 text-xs text-slate-800">
              <span className="font-semibold">What to do:</span>{' '}
              {developerView ? capiResult.remediationAdvice : plainVerdict.fix}
            </div>
          </div>

          {/* Attribution Health Scorecard */}
          <SignalHealthScorecard
            score={capiResult.signalHealthScore}
            matchProbability={capiResult.estimatedMatchProbability}
            factors={capiResult.healthFactors}
          />

          {developerView && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  conversionEvents payload
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Version {LINKEDIN_CONSTANTS.API_VERSIONING_HEADER}. Emails are trimmed and
                  lowercased before SHA-256. Phones are E.164 digits without the leading +, then
                  SHA-256. The lead URN is user.lead, not a userIds entry.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const text = JSON.stringify(
                      {
                        rule: capiResult.conversionRule,
                        event: capiResult.generatedPayload,
                      },
                      null,
                      2
                    );
                    void navigator.clipboard?.writeText(text);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:border-[#0A66C2]"
                >
                  Copy JSON
                </button>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'DISPATCH_CAPI_EVENT' })}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#0A66C2] rounded-lg hover:bg-[#004182]"
                >
                  Log request
                </button>
              </div>
            </div>
            <div className="px-5 py-3 space-y-2 border-b border-slate-100">
              {capiResult.normalization.map((row) => (
                <p key={row.label} className="text-[11px] text-slate-600 font-mono leading-relaxed">
                  {row.label}
                  {row.included ? '' : ' (not in this payload)'}: {JSON.stringify(row.raw)} →{' '}
                  {row.normalized} → {row.sha256}
                </p>
              ))}
              <p className="text-[11px] text-slate-600 font-mono leading-relaxed">
                li_fat_id example: {IDENTIFIER_EXAMPLES.liFatId}
                {capiResult.liFatIdUsable ? '' : ' (omitted until the click ID is usable)'}
              </p>
              <p className="text-[11px] text-slate-600 font-mono leading-relaxed">
                user.lead: {IDENTIFIER_EXAMPLES.leadUrn}
                {capiInput.hasLeadUrn ? '' : ' (omitted)'}
              </p>
            </div>
            <pre className="px-5 py-4 text-[11px] leading-relaxed font-mono text-slate-800 overflow-x-auto bg-slate-50">
              {JSON.stringify(
                {
                  conversionRule: {
                    method: 'POST',
                    url: 'https://api.linkedin.com/rest/conversions?autoAssociationType=ALL_CAMPAIGNS',
                    body: capiResult.conversionRule,
                  },
                  conversionEvent: {
                    method: 'POST',
                    url: 'https://api.linkedin.com/rest/conversionEvents',
                    headers: {
                      Authorization: 'Bearer <ACCESS_TOKEN>',
                      'Linkedin-Version': LINKEDIN_CONSTANTS.API_VERSIONING_HEADER,
                      'X-Restli-Protocol-Version': LINKEDIN_CONSTANTS.API_PROTOCOL_VERSION,
                    },
                    body: capiResult.generatedPayload,
                  },
                },
                null,
                2
              )}
            </pre>
          </div>
          )}

          {/* Connected buyer signals */}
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
