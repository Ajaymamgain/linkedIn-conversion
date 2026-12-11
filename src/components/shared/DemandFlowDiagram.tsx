import type {
  RoiSavingsBreakdown,
  RoiSimulatorInput,
} from '../../lib/engine/roiEngine';

interface DemandFlowDiagramProps {
  roiInput: RoiSimulatorInput;
  roiSavings: RoiSavingsBreakdown;
}

const NODE_WIDTH = 168;
const NODE_HEIGHT = 86;
const NODE_Y = 74;
const NODE_XS = [22, 224, 426, 628, 830];
const VIEW_WIDTH = 1020;
const VIEW_HEIGHT = 258;

function formatCompactUsd(amount: number): string {
  if (amount >= 1_000_000) {
    return `$${(amount / 1_000_000).toFixed(2)}M`;
  }
  if (amount >= 1_000) {
    return `$${Math.round(amount / 1_000).toLocaleString()}k`;
  }
  return `$${Math.round(amount).toLocaleString()}`;
}

export function DemandFlowDiagram({
  roiInput,
  roiSavings,
}: DemandFlowDiagramProps) {
  const { funnelSteps } = roiSavings;

  const feedbackHealthy = roiSavings.apiMatchRatePct >= 75;
  const feedbackColor = feedbackHealthy
    ? '#0A66C2'
    : roiSavings.apiMatchRatePct >= 30
      ? '#D97706'
      : '#DC2626';

  const suppressionColor = roiInput.apiStreamingSuppression
    ? '#059669'
    : '#DC2626';

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Closed-Loop B2B Demand &amp; Revenue Flow
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            See how connecting your CRM directly to LinkedIn improves targeting, eliminates
            wasted ad spend on closed deals, and proves revenue impact.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-[#0A66C2]" />
            <span>Automated Revenue Signal</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-emerald-600" />
            <span>Auto-Excluded Spend</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-red-600" />
            <span>Budget Leak / Risk</span>
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
          className="w-full min-w-[780px] h-auto select-none"
          role="img"
          aria-label="Animated closed-loop B2B LinkedIn demand and revenue flow diagram"
        >
          <defs>
            <marker
              id="arrow-blue"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#0A66C2" />
            </marker>
            <marker
              id="arrow-amber"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#D97706" />
            </marker>
            <marker
              id="arrow-red"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#DC2626" />
            </marker>
            <marker
              id="arrow-green"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#059669" />
            </marker>
          </defs>

          {/* Closed-Loop Revenue Feedback Arc (Top: Stage 5 -> Stage 1 Smarter Targeting) */}
          <path
            d={`M ${NODE_XS[4] + NODE_WIDTH / 2} ${NODE_Y} C ${NODE_XS[4] + NODE_WIDTH / 2} 18, ${NODE_XS[0] + NODE_WIDTH / 2} 18, ${NODE_XS[0] + NODE_WIDTH / 2} ${NODE_Y - 4}`}
            fill="none"
            stroke={feedbackColor}
            strokeWidth={2}
            className="animate-flow-dash"
            markerEnd={
              feedbackHealthy
                ? 'url(#arrow-blue)'
                : roiSavings.apiMatchRatePct >= 30
                  ? 'url(#arrow-amber)'
                  : 'url(#arrow-red)'
            }
          />
          <rect
            x={VIEW_WIDTH / 2 - 210}
            y={8}
            width={420}
            height={24}
            rx={6}
            fill="#FFFFFF"
            stroke={feedbackColor}
            strokeWidth={1}
          />
          <text
            x={VIEW_WIDTH / 2}
            y={24}
            textAnchor="middle"
            className="font-mono"
            fontSize={10.5}
            fontWeight={600}
            fill={feedbackColor}
          >
            {`Revenue Feedback Loop: ${roiSavings.apiMatchRatePct}% Match (vs ${roiSavings.manualMatchRatePct}% Manual) · +${roiSavings.projectedSqlLiftPct}% More SQLs`}
          </text>

          {/* Auto-Exclusion Branch (Bottom: Stage 4 -> Stage 1 Exclusion) */}
          <path
            d={`M ${NODE_XS[3] + NODE_WIDTH / 2} ${NODE_Y + NODE_HEIGHT} C ${NODE_XS[3] + NODE_WIDTH / 2} 226, ${NODE_XS[0] + NODE_WIDTH / 2} 226, ${NODE_XS[0] + NODE_WIDTH / 2} ${NODE_Y + NODE_HEIGHT + 4}`}
            fill="none"
            stroke={suppressionColor}
            strokeWidth={1.75}
            className={
              roiInput.apiStreamingSuppression
                ? 'animate-flow-dash'
                : 'animate-flow-dash-slow'
            }
            markerEnd={
              roiInput.apiStreamingSuppression
                ? 'url(#arrow-green)'
                : 'url(#arrow-red)'
            }
          />
          <rect
            x={204}
            y={214}
            width={428}
            height={24}
            rx={6}
            fill="#FFFFFF"
            stroke={suppressionColor}
            strokeWidth={1}
          />
          <text
            x={418}
            y={230}
            textAnchor="middle"
            className="font-mono"
            fontSize={10.5}
            fontWeight={600}
            fill={suppressionColor}
          >
            {roiInput.apiStreamingSuppression
              ? `Instant Ad Exclusion Active · Saving $${roiSavings.monthlySuppressionWasteManual.toLocaleString()}/mo`
              : `Weekly Spreadsheet Delay · Wasting $${roiSavings.monthlySuppressionWasteManual.toLocaleString()}/mo`}
          </text>

          {/* Forward connectors between the 5 stages */}
          {funnelSteps.slice(0, 4).map((step, idx) => {
            const x1 = NODE_XS[idx] + NODE_WIDTH;
            const x2 = NODE_XS[idx + 1] - 4;
            const y = NODE_Y + NODE_HEIGHT / 2;
            const nextStatus = funnelSteps[idx + 1]?.status ?? 'NOMINAL';
            const stroke =
              nextStatus === 'LEAKING'
                ? '#DC2626'
                : nextStatus === 'WARNING'
                  ? '#D97706'
                  : '#0A66C2';
            const marker =
              nextStatus === 'LEAKING'
                ? 'url(#arrow-red)'
                : nextStatus === 'WARNING'
                  ? 'url(#arrow-amber)'
                  : 'url(#arrow-blue)';

            return (
              <line
                key={`conn-${step.id}`}
                x1={x1}
                y1={y}
                x2={x2}
                y2={y}
                stroke={stroke}
                strokeWidth={2}
                className="animate-flow-dash"
                markerEnd={marker}
              />
            );
          })}

          {/* 5 Demand Stage Nodes */}
          {funnelSteps.map((step, idx) => {
            const x = NODE_XS[idx];
            const border =
              step.status === 'LEAKING'
                ? '#FCA5A5'
                : step.status === 'WARNING'
                  ? '#FCD34D'
                  : '#CBD5E1';
            const bg =
              step.status === 'LEAKING'
                ? '#FEF2F2'
                : step.status === 'WARNING'
                  ? '#FFFBEB'
                  : '#F8FAFC';
            const accent =
              step.status === 'LEAKING'
                ? '#B91C1C'
                : step.status === 'WARNING'
                  ? '#B45309'
                  : '#0A66C2';

            const isMatchStep = step.id === 'capi_loop';
            const primaryMetric = isMatchStep
              ? `${step.apiCount}%`
              : step.id === 'closed_won'
                ? `${step.apiCount.toFixed(1)} deals`
                : step.apiCount.toLocaleString();

            const secondaryMetric =
              step.id === 'target_icp'
                ? `${formatCompactUsd(step.apiValueUsd)}/mo spend`
                : step.id === 'engaged_mql'
                  ? `CPL $${roiInput.blendedCpl}`
                  : `${formatCompactUsd(step.apiValueUsd)}/mo`;

            return (
              <g key={step.id} transform={`translate(${x}, ${NODE_Y})`}>
                <rect
                  x={0}
                  y={0}
                  width={NODE_WIDTH}
                  height={NODE_HEIGHT}
                  rx={10}
                  fill={bg}
                  stroke={border}
                  strokeWidth={1.25}
                />
                <text
                  x={12}
                  y={21}
                  fontSize={11.5}
                  fontWeight={700}
                  fill="#0F172A"
                >
                  {step.label}
                </text>
                <text x={12} y={36} fontSize={9.5} fill="#64748B">
                  {step.sublabel}
                </text>

                <text
                  x={12}
                  y={61}
                  className="font-mono"
                  fontSize={16}
                  fontWeight={700}
                  fill={accent}
                >
                  {primaryMetric}
                </text>
                <text
                  x={NODE_WIDTH - 12}
                  y={61}
                  textAnchor="end"
                  className="font-mono"
                  fontSize={10}
                  fontWeight={500}
                  fill="#475569"
                >
                  {secondaryMetric}
                </text>

                <text
                  x={12}
                  y={77}
                  fontSize={9}
                  fill={
                    step.status === 'LEAKING'
                      ? '#B91C1C'
                      : step.status === 'WARNING'
                        ? '#92400E'
                        : '#64748B'
                  }
                >
                  {step.note.length > 30
                    ? `${step.note.slice(0, 29)}...`
                    : step.note}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
