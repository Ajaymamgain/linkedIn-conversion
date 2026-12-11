import type { CapiSimulationInput, CapiSimulationResult } from '../../lib/types';
import { LINKEDIN_CONSTANTS } from '../../lib/engine/constants';

interface TimelineVisualizerProps {
  input: CapiSimulationInput;
  result: CapiSimulationResult;
}

const MAX_AXIS_DAY = 400;
const PADDING_LEFT = 42;
const PADDING_RIGHT = 32;
const VIEW_WIDTH = 960;
const TRACK_WIDTH = VIEW_WIDTH - PADDING_LEFT - PADDING_RIGHT;
const AXIS_Y = 108;

function dayToX(day: number): number {
  const clamped = Math.max(0, Math.min(MAX_AXIS_DAY, day));
  return PADDING_LEFT + (clamped / MAX_AXIS_DAY) * TRACK_WIDTH;
}

const MILESTONES = [
  { day: 0, label: 'Day 0', sub: 'Ad Click / Form' },
  { day: 30, label: 'Day 30', sub: 'Cookie Expires' },
  { day: 90, label: 'Day 90', sub: 'CRM Upload Limit' },
  { day: 180, label: 'Day 180', sub: 'Optional on qualified types' },
  { day: 365, label: 'Day 365', sub: 'Optional on qualified types' },
];

export function TimelineVisualizer({ input, result }: TimelineVisualizerProps) {
  const convX = dayToX(input.daysSinceTouchpoint);
  const uploadDay = input.daysSinceTouchpoint + input.uploadLagDays;
  const uploadX = dayToX(Math.min(MAX_AXIS_DAY, uploadDay));
  const lookbackX = dayToX(result.applicableLookbackDays);
  const cookieX = dayToX(LINKEDIN_CONSTANTS.LI_FAT_ID_COOKIE_TTL_DAYS);

  const uploadRejected =
    input.uploadLagDays > LINKEDIN_CONSTANTS.CAPI_MAX_UPLOAD_CUTOFF_DAYS;
  const outsideLookback =
    input.daysSinceTouchpoint > result.applicableLookbackDays;

  const markerColor =
    result.status === 'ATTRIBUTED'
      ? '#059669'
        : result.status === 'ACCEPTED_DEDUPLICATED'
        ? '#0A66C2'
        : result.status === 'ACCEPTED_LOW_MATCH' || result.status === 'ACCEPTED_OUTSIDE_WINDOW'
          ? '#D97706'
          : '#DC2626';

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            B2B Deal &amp; Attribution Timeline (Day 0 &ndash; Day 400)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Rule post-click window:{' '}
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {result.applicableLookbackDays} days
            </span>{' '}
            · CRM upload delay:{' '}
            <span
              className={`font-mono font-semibold tabular-nums ${
                uploadRejected ? 'text-red-700' : 'text-slate-800'
              }`}
            >
              +{input.uploadLagDays}d
            </span>{' '}
            (must sync within 90 days of closing)
          </p>
        </div>

        {/* Concise legend */}
        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#0A66C2]/15 border border-[#0A66C2]/40" />
            <span>Eligible Tracking Window</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/20 border border-emerald-500/50" />
            <span>30-Day Browser Cookie</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                uploadRejected ? 'bg-red-600' : 'bg-[#0A66C2]'
              }`}
            />
            <span>Deal Close &amp; Sync Delay</span>
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${VIEW_WIDTH} 178`}
          className="w-full min-w-[680px] h-auto select-none"
          role="img"
          aria-label={`Attribution timeline showing conversion on Day ${input.daysSinceTouchpoint} with ${input.uploadLagDays} days upload lag`}
        >
          {/* Base full track (Day 0 to Day 400) */}
          <rect
            x={PADDING_LEFT}
            y={AXIS_Y - 12}
            width={TRACK_WIDTH}
            height={24}
            rx={6}
            fill="#F1F5F9"
          />

          {/* Active Lookback Zone (Day 0 to 180 or 365) */}
          <rect
            x={PADDING_LEFT}
            y={AXIS_Y - 12}
            width={Math.max(0, lookbackX - PADDING_LEFT)}
            height={24}
            rx={6}
            fill={outsideLookback ? '#FEE2E2' : '#E0F2FE'}
            stroke={outsideLookback ? '#FCA5A5' : '#BAE6FD'}
            strokeWidth={1}
          />

          {/* 30-Day Browser Cookie Zone */}
          <rect
            x={PADDING_LEFT}
            y={AXIS_Y - 12}
            width={Math.max(0, cookieX - PADDING_LEFT)}
            height={24}
            rx={6}
            fill="#D1FAE5"
            stroke="#6EE7B7"
            strokeWidth={1}
          />

          {/* Upload Lag Span Bar (from Conversion Day to Upload Day) */}
          {input.uploadLagDays > 0 && (
            <g>
              <line
                x1={convX}
                y1={AXIS_Y - 34}
                x2={uploadX}
                y2={AXIS_Y - 34}
                stroke={uploadRejected ? '#DC2626' : '#0A66C2'}
                strokeWidth={3}
                strokeDasharray={uploadRejected ? '5 3' : undefined}
              />
              <circle
                cx={uploadX}
                cy={AXIS_Y - 34}
                r={4.5}
                fill={uploadRejected ? '#DC2626' : '#0A66C2'}
              />
              <text
                x={(convX + uploadX) / 2}
                y={AXIS_Y - 44}
                textAnchor="middle"
                className="font-mono"
                fontSize={10.5}
                fontWeight={600}
                fill={uploadRejected ? '#B91C1C' : '#0369A1'}
              >
                {uploadRejected
                  ? `Upload Lag: +${input.uploadLagDays}d (>90d REJECTED)`
                  : `Sync Lag: +${input.uploadLagDays}d`}
              </text>
            </g>
          )}

          {/* Milestone vertical reference ticks */}
          {MILESTONES.map((m) => {
            const x = dayToX(m.day);
            const isLookbackEdge = m.day === result.applicableLookbackDays;
            return (
              <g key={m.day}>
                <line
                  x1={x}
                  y1={AXIS_Y - 20}
                  x2={x}
                  y2={AXIS_Y + 24}
                  stroke={isLookbackEdge ? '#0A66C2' : '#94A3B8'}
                  strokeWidth={isLookbackEdge ? 1.75 : 1}
                  strokeDasharray={m.day === 0 ? undefined : '3 3'}
                />
                <text
                  x={x}
                  y={AXIS_Y + 42}
                  textAnchor="middle"
                  className="font-mono"
                  fontSize={11}
                  fontWeight={isLookbackEdge ? 600 : 500}
                  fill={isLookbackEdge ? '#0A66C2' : '#334155'}
                >
                  {m.label}
                </text>
                <text
                  x={x}
                  y={AXIS_Y + 57}
                  textAnchor="middle"
                  fontSize={10}
                  fill="#64748B"
                >
                  {m.sub}
                </text>
              </g>
            );
          })}

          {/* Selected Conversion Event Marker */}
          <g>
            <line
              x1={convX}
              y1={28}
              x2={convX}
              y2={AXIS_Y + 14}
              stroke={markerColor}
              strokeWidth={2}
            />
            <circle
              cx={convX}
              cy={AXIS_Y}
              r={8}
              fill="#FFFFFF"
              stroke={markerColor}
              strokeWidth={3}
            />
            <circle cx={convX} cy={AXIS_Y} r={3} fill={markerColor} />

            {/* Floating callout label positioned safely inside viewport */}
            <g
              transform={`translate(${Math.min(
                VIEW_WIDTH - 135,
                Math.max(95, convX)
              )}, 14)`}
            >
              <rect
                x={-84}
                y={-2}
                width={168}
                height={24}
                rx={5}
                fill={markerColor}
              />
              <text
                x={0}
                y={14}
                textAnchor="middle"
                className="font-mono"
                fontSize={11}
                fontWeight={600}
                fill="#FFFFFF"
              >
                Deal Closed: Day {input.daysSinceTouchpoint}
              </text>
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
}
