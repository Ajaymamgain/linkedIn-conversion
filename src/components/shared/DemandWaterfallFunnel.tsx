import { useMemo, useState } from 'react';
import { ArrowDownRight, Play, Sparkles, X } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { IMPRESSION_CAP_NOTE } from '../../lib/impressionCap';
import { scrollToSection } from '../layout/Header';

interface WaterfallTier {
  idx: number;
  code: string;
  title: string;
  timingLabel: string;
  volumeLabel: string;
  subVolumeLabel: string;
  stepConvLabel: string;
  roleLabel: string;
  roleKind: 'primary' | 'good' | 'amber' | 'danger' | 'neutral';
  fill: string;
  fillHover: string;
  topWidth: number;
  botWidth: number;
  headline: string;
  whyMatters: string;
  signalImpact: string;
  linkedinAction: string;
  targetSection: 'flow' | 'timeline' | 'budget';
}

function formatCompactUsd(amount: number): string {
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(2)}M`;
  if (amount >= 1_000) return `$${Math.round(amount / 1_000).toLocaleString()}k`;
  return `$${Math.round(amount).toLocaleString()}`;
}

export function DemandWaterfallFunnel() {
  const { state, dispatch, stageMetrics, roiSavings, wastedSpend } = useSimulation();
  const { roiInput, abmConfig } = state;

  const [selectedIdx, setSelectedIdx] = useState<number>(2);
  const [popoverIdx, setPopoverIdx] = useState<number | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const totalAccounts =
    abmConfig.tierCounts.TIER_1 +
    abmConfig.tierCounts.TIER_2 +
    abmConfig.tierCounts.TIER_3;
  const reachableMembers = stageMetrics
    .filter((s) => s.deliveryStatus === 'ACTIVE')
    .reduce((sum, s) => sum + s.estimatedMatchedMembers, 0);
  const blockedCount = stageMetrics.filter(
    (s) => s.deliveryStatus === 'DELIVERY_BLOCKED'
  ).length;

  const monthlyLeads = Math.max(1, Math.round(roiInput.monthlyAdSpend / roiInput.blendedCpl));
  const monthlySqls = Math.max(
    1,
    Math.round(monthlyLeads * (roiInput.monthlyMqlToSqlRate / 100))
  );
  const monthlyWon = Math.max(
    0.2,
    Number((monthlySqls * (roiInput.sqlToClosedWonRate / 100)).toFixed(1))
  );
  const monthlyWonUsd = monthlyWon * roiInput.avgDealAcv;
  const creditedUsd = roiSavings.apiVisibleRevenueMonthly;
  const creditedDeals = Number((creditedUsd / Math.max(1, roiInput.avgDealAcv)).toFixed(1));

  const uploadRejected = roiInput.crmSyncLagDays > 90;
  const cookieExpired = roiInput.salesCycleDays > 30 && !roiInput.crmCachedClickId;

  const tiers = useMemo<WaterfallTier[]>(() => {
    const leadToSqlPct = roiInput.monthlyMqlToSqlRate;
    const sqlToWonPct = roiInput.sqlToClosedWonRate;
    const matchPct = roiSavings.apiMatchRatePct;

    return [
      {
        idx: 0,
        code: 'ICP',
        title: 'Target Buying Committee',
        timingLabel: `${totalAccounts} accts`,
        volumeLabel: reachableMembers.toLocaleString(),
        subVolumeLabel: `${formatCompactUsd(roiInput.monthlyAdSpend)}/mo spend`,
        stepConvLabel: '100% target list',
        roleLabel:
          blockedCount > 0
            ? `${blockedCount} stage${blockedCount > 1 ? 's' : ''} paused (<300)`
            : 'All active lists >300',
        roleKind: blockedCount > 0 ? 'amber' : 'good',
        fill: '#0A66C2',
        fillHover: '#004182',
        topWidth: 268,
        botWidth: 230,
        headline: 'LinkedIn pauses any list under 300 matched people',
        whyMatters:
          'A matched audience under 300 members cannot be used, including an exclusion. Campaign Manager shows it as under 300. The people count here is a 70% planning estimate.',
        signalImpact: `${reachableMembers.toLocaleString()} reachable buyers (~70% match)`,
        linkedinAction: 'Matched Audiences (300-member minimum)',
        targetSection: 'flow',
      },
      {
        idx: 1,
        code: 'MQL',
        title: 'Engaged & Lead Forms',
        timingLabel: 'Day 1–14',
        volumeLabel: monthlyLeads.toLocaleString(),
        subVolumeLabel: `CPL $${roiInput.blendedCpl}`,
        stepConvLabel: roiInput.useLeadGenFormUrn ? 'Native Lead Form' : 'Website form',
        roleLabel: roiInput.useLeadGenFormUrn ? 'Signed-in lead' : 'Cookie-dependent',
        roleKind: roiInput.useLeadGenFormUrn ? 'good' : 'amber',
        fill: '#0284C7',
        fillHover: '#0369A1',
        topWidth: 224,
        botWidth: 186,
        headline: 'A Lead Gen Form is tied to the signed-in member',
        whyMatters:
          'The person submits the form while signed in. Sending that form response with a later CRM event does not depend on the site cookie. LinkedIn does not publish a match rate for it.',
        signalImpact: roiInput.useLeadGenFormUrn
          ? 'Match rate not published'
          : 'Relies on 30-day click cookie',
        linkedinAction: 'Lead form response',
        targetSection: 'flow',
      },
      {
        idx: 2,
        code: 'SQL',
        title: 'Qualified Pipeline',
        timingLabel: `Day ${Math.min(45, Math.round(roiInput.salesCycleDays * 0.35))}`,
        volumeLabel: monthlySqls.toLocaleString(),
        subVolumeLabel: `${formatCompactUsd(monthlySqls * roiInput.avgDealAcv)} pipeline`,
        stepConvLabel: `${leadToSqlPct}% of leads`,
        roleLabel: `Est. +${roiSavings.projectedSqlLiftPct}% SQL lift`,
        roleKind: 'primary',
        fill: '#0D9488',
        fillHover: '#0F766E',
        topWidth: 180,
        botWidth: 144,
        headline: 'Qualified milestones can be sent back for optimization',
        whyMatters:
          'LinkedIn can use matched CRM events for optimization. Any extra pipeline on this page is this planner’s estimate, not a LinkedIn guarantee.',
        signalImpact: `Est. +${formatCompactUsd(roiSavings.additionalAnnualPipeline)}/yr pipeline`,
        linkedinAction: 'Closed-loop conversion',
        targetSection: 'timeline',
      },
      {
        idx: 3,
        code: 'WON',
        title: 'Closed-Won Deals',
        timingLabel: `Day ${roiInput.salesCycleDays}`,
        volumeLabel: `${monthlyWon}`,
        subVolumeLabel: `${formatCompactUsd(monthlyWonUsd)}/mo won`,
        stepConvLabel: `${sqlToWonPct}% win rate`,
        roleLabel: roiInput.apiStreamingSuppression
          ? `Auto-excluded · ${formatCompactUsd(wastedSpend.manualMonthlyWaste)}/mo saved`
          : `Leaking ${formatCompactUsd(wastedSpend.manualMonthlyWaste)}/mo`,
        roleKind: roiInput.apiStreamingSuppression ? 'good' : 'danger',
        fill: '#059669',
        fillHover: '#047857',
        topWidth: 138,
        botWidth: 108,
        headline: 'Stop paying to advertise to accounts that already closed',
        whyMatters:
          'This model estimates that a weekly file leaves closed accounts in market for about 3.5 days each week. A live list update removes them after LinkedIn processes it, which can take up to 48 hours the first time.',
        signalImpact: `${formatCompactUsd(roiSavings.annualAdSpendSaved)}/yr ad waste avoided`,
        linkedinAction: 'Automated Exclusion Audience',
        targetSection: 'flow',
      },
      {
        idx: 4,
        code: 'ROI',
        title: 'Credited to LinkedIn',
        timingLabel: `+${roiInput.crmSyncLagDays}d sync`,
        volumeLabel: `${creditedDeals}`,
        subVolumeLabel: `${formatCompactUsd(creditedUsd)}/mo credited`,
        stepConvLabel: `${matchPct}% matched`,
        roleLabel: uploadRejected
          ? 'Blocked (>90d upload)'
          : cookieExpired
            ? 'Low match (cookie lost)'
            : `${roiSavings.apiEffectiveRoas.toFixed(1)}x reported ROAS`,
        roleKind: uploadRejected ? 'danger' : cookieExpired ? 'amber' : 'primary',
        fill: uploadRejected ? '#E11D48' : cookieExpired ? '#D97706' : '#0F172A',
        fillHover: uploadRejected ? '#BE123C' : cookieExpired ? '#B45309' : '#1E293B',
        topWidth: 102,
        botWidth: 78,
        headline: uploadRejected
          ? 'CRM uploads older than 90 days are rejected'
          : 'Prove multi-month revenue past the 30-day cookie cliff',
        whyMatters: uploadRejected
          ? 'LinkedIn rejects any conversion uploaded more than 90 days after it occurred—even if the deal fell inside a 365-day attribution window.'
          : 'Saving the LinkedIn Click ID in your CRM for 1 year and syncing deals promptly keeps closed revenue visible to leadership and the CFO.',
        signalImpact: `${formatCompactUsd(roiSavings.annualRecoveredAttribution)}/yr newly credited`,
        linkedinAction: 'Closed-Loop Revenue Reporting',
        targetSection: 'timeline',
      },
    ];
  }, [
    totalAccounts,
    reachableMembers,
    blockedCount,
    roiInput,
    monthlyLeads,
    monthlySqls,
    monthlyWon,
    monthlyWonUsd,
    creditedDeals,
    creditedUsd,
    roiSavings,
    wastedSpend.manualMonthlyWaste,
    uploadRejected,
    cookieExpired,
  ]);

  const activeTier = tiers[selectedIdx] ?? tiers[2];
  const popoverTier = popoverIdx !== null ? tiers[popoverIdx] : null;

  // Geometry for SVG waterfall (matches googleconversion.vercel.app/#funnel rhythm)
  const SVG_W = 768;
  const SVG_H = 424;
  const CENTER_X = 356;
  const ROW_STEP = 76;
  const START_Y = 26;
  const BAR_H = 58;
  const CUTOFF_Y = START_Y + 3 * ROW_STEP + BAR_H + 9; // right between WON and CREDITED

  return (
    <section
      aria-label="Interactive LinkedIn ABM Demand Waterfall"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Top Card Header */}
      <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            ABM Demand Waterfall Funnel
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Click any stage to see <strong className="text-slate-700">why it matters</strong> for
            LinkedIn targeting and revenue credit.
          </p>
        </div>

        <div className="inline-flex items-center gap-3 text-xs text-slate-500 font-mono tabular-nums shrink-0">
          <span>{formatCompactUsd(roiInput.monthlyAdSpend)}/mo</span>
          <span aria-hidden="true">·</span>
          <span>{formatCompactUsd(roiInput.avgDealAcv)} ACV</span>
          <span aria-hidden="true">·</span>
          <span>{roiInput.salesCycleDays}d cycle</span>
        </div>
      </div>

      {/* Main 12-Col Split: 8-Col Interactive SVG Waterfall + 4-Col Stage Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Interactive SVG Waterfall */}
        <div className="lg:col-span-8 p-5 relative">
          <div className="overflow-x-auto">
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              className="w-full min-w-[640px] h-auto select-none"
              role="img"
              aria-label="Interactive LinkedIn ABM Demand Waterfall from Target Buying Committee to Credited Revenue"
            >
              {/* Column Headers */}
              <text x={14} y={13} fontSize={10} fontWeight={600} fill="#64748B">
                STAGE
              </text>
              <text
                x={CENTER_X}
                y={13}
                textAnchor="middle"
                fontSize={10}
                fontWeight={600}
                fill="#64748B"
              >
                MONTHLY VOLUME &amp; VALUE
              </text>
              <text x={528} y={13} fontSize={10} fontWeight={600} fill="#64748B">
                CONVERSION · LINKEDIN ROLE
              </text>

              {/* Dashed LinkedIn Cutoff Rule Line */}
              <g>
                <line
                  x1={12}
                  y1={CUTOFF_Y}
                  x2={SVG_W - 12}
                  y2={CUTOFF_Y}
                  stroke={uploadRejected || cookieExpired ? '#E11D48' : '#0A66C2'}
                  strokeWidth={1.5}
                  strokeDasharray="6 5"
                />
                <rect
                  x={CENTER_X - 186}
                  y={CUTOFF_Y - 11}
                  width={372}
                  height={22}
                  rx={4}
                  fill={uploadRejected || cookieExpired ? '#FFF1F2' : '#EFF6FF'}
                  stroke={uploadRejected || cookieExpired ? '#FECDD3' : '#BFDBFE'}
                  strokeWidth={1}
                />
                <text
                  x={CENTER_X}
                  y={CUTOFF_Y + 3.5}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={700}
                  fontFamily="IBM Plex Mono, monospace"
                  fill={uploadRejected || cookieExpired ? '#BE123C' : '#0A66C2'}
                >
                  {uploadRejected
                    ? `UPLOAD REJECTED · ${roiInput.crmSyncLagDays}d LAG EXCEEDS 90d LIMIT`
                    : cookieExpired
                      ? 'COOKIE CLIFF · 30d COOKIE EXPIRED (ENABLE 1-YR CRM ID)'
                      : 'LINKEDIN RULES · 300-MIN FLOOR · 30d COOKIE · 90d UPLOAD MAX'}
                </text>
              </g>

              {/* 5 Interactive Trapezoid Tiers */}
              {tiers.map((tier) => {
                const extraOffset = tier.idx === 4 ? 18 : 0;
                const yTop = START_Y + tier.idx * ROW_STEP + extraOffset;
                const yMid = yTop + BAR_H / 2;
                const yBot = yTop + BAR_H;

                const isSelected = selectedIdx === tier.idx;
                const isPopoverOpen = popoverIdx === tier.idx;
                const isHovered = hoveredIdx === tier.idx;

                const x1 = CENTER_X - tier.topWidth / 2;
                const x2 = CENTER_X + tier.topWidth / 2;
                const x3 = CENTER_X + tier.botWidth / 2;
                const x4 = CENTER_X - tier.botWidth / 2;
                const points = `${x1},${yTop} ${x2},${yTop} ${x3},${yBot} ${x4},${yBot}`;

                const roleColor =
                  tier.roleKind === 'primary'
                    ? '#0A66C2'
                    : tier.roleKind === 'good'
                      ? '#047857'
                      : tier.roleKind === 'danger'
                        ? '#BE123C'
                        : tier.roleKind === 'amber'
                          ? '#B45309'
                          : '#64748B';

                return (
                  <g
                    key={tier.code}
                    role="button"
                    tabIndex={0}
                    aria-expanded={isPopoverOpen}
                    onMouseEnter={() => setHoveredIdx(tier.idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => {
                      setSelectedIdx(tier.idx);
                      setPopoverIdx((cur) => (cur === tier.idx ? null : tier.idx));
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedIdx(tier.idx);
                        setPopoverIdx((cur) => (cur === tier.idx ? null : tier.idx));
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    {/* Row Hover / Active Highlight */}
                    <rect
                      x={6}
                      y={yTop - 5}
                      width={SVG_W - 12}
                      height={BAR_H + 10}
                      rx={8}
                      fill={isSelected ? '#F0F9FF' : isHovered ? '#F8FAFC' : 'transparent'}
                      stroke={isSelected ? '#0A66C2' : isHovered ? '#CBD5E1' : 'transparent'}
                      strokeWidth={isSelected ? 1.5 : 1}
                    />

                    {/* Left: Stage Title & Timing */}
                    <text
                      x={16}
                      y={yMid - 4}
                      fontSize={12.5}
                      fontWeight={700}
                      fill="#0F172A"
                    >
                      {tier.title}
                    </text>
                    <text
                      x={16}
                      y={yMid + 14}
                      fontSize={11}
                      fontFamily="IBM Plex Mono, monospace"
                      fill="#64748B"
                    >
                      {tier.code} · {tier.timingLabel}
                    </text>

                    {/* Center: Trapezoid Bar */}
                    <polygon
                      points={points}
                      fill={isSelected || isHovered ? tier.fillHover : tier.fill}
                      stroke={isSelected ? '#0F172A' : 'none'}
                      strokeWidth={isSelected ? 2 : 0}
                    />
                    <text
                      x={CENTER_X}
                      y={yMid - 2}
                      textAnchor="middle"
                      fontSize={16}
                      fontWeight={700}
                      fontFamily="IBM Plex Mono, monospace"
                      fill="#FFFFFF"
                    >
                      {tier.volumeLabel}
                    </text>
                    <text
                      x={CENTER_X}
                      y={yMid + 15}
                      textAnchor="middle"
                      fontSize={10.5}
                      fontFamily="IBM Plex Mono, monospace"
                      fill="rgba(255,255,255,0.9)"
                    >
                      {tier.subVolumeLabel}
                    </text>

                    {/* Right: Conversion & LinkedIn Role */}
                    <text
                      x={528}
                      y={yMid - 4}
                      fontSize={11.5}
                      fontWeight={600}
                      fontFamily="IBM Plex Mono, monospace"
                      fill="#334155"
                    >
                      {tier.stepConvLabel}
                    </text>
                    <text
                      x={528}
                      y={yMid + 14}
                      fontSize={11}
                      fontWeight={
                        tier.roleKind === 'primary' || tier.roleKind === 'danger' ? 700 : 500
                      }
                      fill={roleColor}
                    >
                      {tier.roleLabel}
                    </text>

                    {/* Expand Trigger */}
                    <text
                      x={SVG_W - 16}
                      y={yMid + 4}
                      textAnchor="end"
                      fontSize={10.5}
                      fontWeight={600}
                      fill={isPopoverOpen ? '#0A66C2' : '#64748B'}
                    >
                      {isPopoverOpen ? 'Close ×' : 'Why? ▾'}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Progressive Disclosure "Why this matters" Popover */}
          {popoverTier && (
            <div
              role="dialog"
              aria-label={`Why ${popoverTier.title} matters`}
              className="absolute inset-x-4 sm:left-auto sm:right-6 sm:w-[390px] z-20 bg-white border border-slate-300 rounded-xl shadow-xl p-4 space-y-3"
              style={
                popoverTier.idx >= 3
                  ? { bottom: '18%' }
                  : { top: `${Math.min(54, 16 + popoverTier.idx * 16)}%` }
              }
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#0A66C2]">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Why this matters · {popoverTier.code}</span>
                  </div>
                  <h4 className="mt-0.5 text-sm font-bold text-slate-900">
                    {popoverTier.headline}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setPopoverIdx(null)}
                  aria-label="Close popover"
                  className="p-1 text-slate-400 hover:text-slate-900 rounded-md hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {popoverTier.whyMatters}
              </p>

              <div className="pt-2.5 border-t border-slate-200 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">Impact</span>
                  <span className="font-mono text-[11px] font-semibold text-slate-900 text-right">
                    {popoverTier.signalImpact}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">LinkedIn lever</span>
                  <span className="text-[11px] text-slate-700 text-right">
                    {popoverTier.linkedinAction}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setPopoverIdx(null);
                    scrollToSection(popoverTier.targetSection);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0A66C2] hover:bg-[#004182] rounded-lg transition-colors"
                >
                  <Play className="w-3 h-3" aria-hidden="true" />
                  <span>Explore Below</span>
                  <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Synced Stage Inspector + LinkedIn Platform Rules */}
        <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-200 p-5 sm:p-6 flex flex-col justify-between gap-6 bg-slate-50/50">
          <div className="space-y-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
                <span>{activeTier.code}</span>
                <span aria-hidden="true">·</span>
                <span>{activeTier.timingLabel}</span>
              </div>
              <h3 className="mt-1 text-base font-bold text-slate-900">{activeTier.title}</h3>
            </div>

            <div className="grid grid-cols-2 gap-3 py-3 border-y border-slate-200 font-mono tabular-nums">
              <div>
                <div className="text-[11px] font-sans text-slate-500">Monthly Volume</div>
                <div className="mt-0.5 text-lg font-bold text-slate-900">
                  {activeTier.volumeLabel}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-sans text-slate-500">LinkedIn Status</div>
                <div
                  className={`mt-0.5 text-xs font-sans font-semibold leading-snug ${
                    activeTier.roleKind === 'primary'
                      ? 'text-[#0A66C2]'
                      : activeTier.roleKind === 'good'
                        ? 'text-emerald-700'
                        : activeTier.roleKind === 'danger'
                          ? 'text-red-700'
                          : 'text-amber-700'
                  }`}
                >
                  {activeTier.roleLabel}
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">{activeTier.whyMatters}</p>

            <button
              type="button"
              onClick={() => scrollToSection(activeTier.targetSection)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0A66C2] hover:bg-[#004182] rounded-lg transition-colors"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Inspect {activeTier.code} Details Below</span>
            </button>
          </div>

          {/* LinkedIn Platform Rules Ledger */}
          <div className="pt-4 border-t border-slate-200 space-y-2 text-xs">
            <div className="font-semibold text-slate-900">LinkedIn Platform Rules</div>
            <div className="flex items-center justify-between text-slate-600">
              <span>Audience Minimum</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                300 people
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>Click Cookie TTL</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                30 days
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>CRM Click ID Mapping</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                365 days
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>CRM Upload Cutoff</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                90 days max
              </span>
            </div>
            <p className="pt-2 text-[11px] text-slate-600 leading-relaxed">
              <span className="font-semibold text-slate-900">Account impression cap. </span>
              {IMPRESSION_CAP_NOTE}
            </p>
          </div>
        </aside>
      </div>

      {/* Bottom Live Tuning Bar (Sliders directly morph the Waterfall above) */}
      <div className="px-5 sm:px-6 py-4 bg-slate-50/70 border-t border-slate-200 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="block space-y-1.5">
            <span className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">Monthly Spend</span>
              <span className="font-mono font-semibold text-[#0A66C2] tabular-nums">
                {formatCompactUsd(roiInput.monthlyAdSpend)}/mo
              </span>
            </span>
            <input
              type="range"
              min={5000}
              max={150000}
              step={2500}
              value={roiInput.monthlyAdSpend}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_ROI_INPUT',
                  patch: { monthlyAdSpend: Number(e.target.value) },
                })
              }
              className="w-full sim-slider"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">Average Deal (ACV)</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatCompactUsd(roiInput.avgDealAcv)}
              </span>
            </span>
            <input
              type="range"
              min={10000}
              max={250000}
              step={5000}
              value={roiInput.avgDealAcv}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_ROI_INPUT',
                  patch: { avgDealAcv: Number(e.target.value) },
                })
              }
              className="w-full sim-slider"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">Sales Cycle</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {roiInput.salesCycleDays} days
              </span>
            </span>
            <input
              type="range"
              min={15}
              max={365}
              step={5}
              value={roiInput.salesCycleDays}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_ROI_INPUT',
                  patch: { salesCycleDays: Number(e.target.value) },
                })
              }
              className="w-full sim-slider"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">CRM Sync Delay</span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  uploadRejected ? 'text-red-700' : 'text-slate-900'
                }`}
              >
                {roiInput.crmSyncLagDays} days
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={120}
              step={1}
              value={roiInput.crmSyncLagDays}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_ROI_INPUT',
                  patch: { crmSyncLagDays: Number(e.target.value) },
                })
              }
              className="w-full sim-slider"
            />
          </label>
        </div>

        {/* Second compact row: Conversion Rates + 4 CRM Automation Toggles */}
        <div className="pt-3 border-t border-slate-200/80 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-2 text-slate-600">
              <span>CPL $</span>
              <input
                type="number"
                min={30}
                max={600}
                step={5}
                value={roiInput.blendedCpl}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_ROI_INPUT',
                    patch: { blendedCpl: Math.max(30, Number(e.target.value) || 100) },
                  })
                }
                className="w-16 px-2 py-1 font-mono text-xs tabular-nums text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0A66C2]"
              />
            </label>

            <label className="inline-flex items-center gap-2 text-slate-600">
              <span>Lead → SQL %</span>
              <input
                type="number"
                min={5}
                max={60}
                step={1}
                value={roiInput.monthlyMqlToSqlRate}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_ROI_INPUT',
                    patch: {
                      monthlyMqlToSqlRate: Math.max(
                        5,
                        Math.min(60, Number(e.target.value) || 20)
                      ),
                    },
                  })
                }
                className="w-14 px-2 py-1 font-mono text-xs tabular-nums text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0A66C2]"
              />
            </label>

            <label className="inline-flex items-center gap-2 text-slate-600">
              <span>SQL → Won %</span>
              <input
                type="number"
                min={5}
                max={60}
                step={1}
                value={roiInput.sqlToClosedWonRate}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_ROI_INPUT',
                    patch: {
                      sqlToClosedWonRate: Math.max(
                        5,
                        Math.min(60, Number(e.target.value) || 20)
                      ),
                    },
                  })
                }
                className="w-14 px-2 py-1 font-mono text-xs tabular-nums text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0A66C2]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-700">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={roiInput.apiStreamingSuppression}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_ROI_INPUT',
                    patch: { apiStreamingSuppression: e.target.checked },
                  })
                }
                className="h-3.5 w-3.5 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
              />
              <span>Auto-exclude closed</span>
            </label>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={roiInput.crmCachedClickId}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_ROI_INPUT',
                    patch: { crmCachedClickId: e.target.checked },
                  })
                }
                className="h-3.5 w-3.5 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
              />
              <span>1-yr Click ID</span>
            </label>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={roiInput.useLeadGenFormUrn}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_ROI_INPUT',
                    patch: { useLeadGenFormUrn: e.target.checked },
                  })
                }
                className="h-3.5 w-3.5 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
              />
              <span>Lead Gen Forms</span>
            </label>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={roiInput.includePersonalEmailHash}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_ROI_INPUT',
                    patch: { includePersonalEmailHash: e.target.checked },
                  })
                }
                className="h-3.5 w-3.5 rounded border-slate-300 text-[#0A66C2] focus:ring-[#0A66C2]"
              />
              <span>Personal email</span>
            </label>
          </div>
        </div>
      </div>
    </section>
  );
}
