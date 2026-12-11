import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Eye,
  Flame,
  Megaphone,
  ShieldAlert,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSimulation } from '../../context/SimulationContext';
import type { CompetitorAd, CompetitorAdFormat } from '../../lib/types';

type CompetitorFilter = 'ALL' | CompetitorAd['competitor'];
type FormatFilter = 'ALL' | CompetitorAdFormat;

const COMPETITORS: CompetitorFilter[] = [
  'ALL',
  'VectraOps',
  'DataForge AI',
  'CloudPulse',
];

const AD_FORMATS: FormatFilter[] = [
  'ALL',
  'Document Ad',
  'Thought Leader Ad',
  'Video Ad',
  'Single Image',
];

export function Tab3OrganicAndCompetitor({
  part = 'all',
}: {
  part?: 'content' | 'competitors' | 'all';
} = {}) {
  const { state, dispatch, stageMetrics } = useSimulation();
  const { organicThreshold, organicPosts, competitorAds } = state;

  const [competitorFilter, setCompetitorFilter] = useState<CompetitorFilter>('ALL');
  const [formatFilter, setFormatFilter] = useState<FormatFilter>('ALL');

  const qualifyingCount = useMemo(
    () => organicPosts.filter((p) => p.engagementRate >= organicThreshold).length,
    [organicPosts, organicThreshold]
  );

  const chartData = useMemo(
    () =>
      organicPosts.map((post, idx) => ({
        name: `Post ${idx + 1}`,
        headline: post.headline,
        engagementRate: post.engagementRate,
        qualifies: post.engagementRate >= organicThreshold,
      })),
    [organicPosts, organicThreshold]
  );

  const filteredCompetitorAds = useMemo(
    () =>
      competitorAds.filter((ad) => {
        if (competitorFilter !== 'ALL' && ad.competitor !== competitorFilter) {
          return false;
        }
        if (formatFilter !== 'ALL' && ad.format !== formatFilter) {
          return false;
        }
        return true;
      }),
    [competitorAds, competitorFilter, formatFilter]
  );

  const stageAccountLookup = useMemo(() => {
    const map: Record<string, { accounts: number; matched: number }> = {};
    for (const m of stageMetrics) {
      map[m.state] = {
        accounts: m.accountCount,
        matched: m.estimatedMatchedMembers,
      };
    }
    return map;
  }, [stageMetrics]);

  const showContent = part === 'all' || part === 'content';
  const showCompetitors = part === 'all' || part === 'competitors';

  return (
    <div className="space-y-6">
      {part === 'all' && (
      <div className="pb-5 border-b border-slate-200 max-w-3xl">
        <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900">
          Content and competitor ads
        </h2>
        <p className="mt-1.5 text-sm sm:text-[15px] text-slate-600 leading-relaxed">
          Turn the strongest company posts into sponsored posts, then review ads competitors
          have kept running.
        </p>
      </div>
      )}

      <div className={`grid grid-cols-1 gap-6 items-start ${showContent && showCompetitors ? 'xl:grid-cols-12' : ''}`}>
        {showContent && (
        <section
          aria-label="Sponsored posts"
          className={`${showCompetitors ? 'xl:col-span-6' : ''} bg-white border border-slate-200 rounded-xl overflow-hidden`}
        >
          <div className="p-5 sm:p-6 border-b border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Posts worth sponsoring
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Company posts that beat your engagement benchmark can become sponsored posts
                </p>
              </div>
              <div className="text-right font-mono text-xs tabular-nums shrink-0">
                <div className="font-semibold text-[#0A66C2]">
                  {qualifyingCount}/{organicPosts.length} qualify
                </div>
                <div className="text-slate-500">
                  &ge; {organicThreshold.toFixed(1)}% ER
                </div>
              </div>
            </div>

            {/* Engagement Rate Threshold Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="organic-er-threshold"
                  className="font-medium text-slate-700"
                >
                  Engagement Rate Promotion Threshold
                </label>
                <span className="font-mono font-semibold text-[#0A66C2] tabular-nums">
                  {organicThreshold.toFixed(1)}%
                </span>
              </div>
              <input
                id="organic-er-threshold"
                type="range"
                min={1.5}
                max={7.5}
                step={0.1}
                value={organicThreshold}
                onChange={(e) =>
                  dispatch({
                    type: 'SET_ORGANIC_THRESHOLD',
                    threshold: Number(e.target.value),
                  })
                }
                className="w-full sim-slider"
              />
              <div className="flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
                <span>1.5%</span>
                <span>4.5% Default</span>
                <span>7.5%</span>
              </div>
            </div>

            {/* Compact Engagement vs Threshold Chart */}
            <div className="h-36 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => `${v}%`}
                    domain={[0, 8]}
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value) => [`${Number(value).toFixed(2)}%`, 'Engagement Rate']}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                      fontFamily: 'IBM Plex Mono',
                    }}
                  />
                  <ReferenceLine
                    y={organicThreshold}
                    stroke="#0A66C2"
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                  />
                  <Bar dataKey="engagementRate" radius={[4, 4, 0, 0]} barSize={28}>
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={entry.qualifies ? '#0A66C2' : '#CBD5E1'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 6 Simulated Organic Posts */}
          <div className="divide-y divide-slate-200">
            {organicPosts.map((post) => {
              const qualifies = post.engagementRate >= organicThreshold;
              return (
                <article
                  key={post.id}
                  className="p-5 hover:bg-slate-50/70 transition-colors space-y-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span className="font-medium text-slate-700">{post.author}</span>
                        <span aria-hidden="true">·</span>
                        <span>{post.format}</span>
                        <span aria-hidden="true">·</span>
                        <span>{post.publishedAgo}</span>
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900 leading-snug">
                        {post.headline}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                        {post.excerpt}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`font-mono text-lg font-bold tabular-nums ${
                          qualifies ? 'text-[#0A66C2]' : 'text-slate-500'
                        }`}
                      >
                        {post.engagementRate.toFixed(2)}%
                      </div>
                      <div className="text-[11px] text-slate-500">Eng. Rate</div>
                    </div>
                  </div>

                  {/* Metrics Row + Action */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-500 tabular-nums">
                      <span>{post.impressions.toLocaleString()} impr</span>
                      <span aria-hidden="true">·</span>
                      <span>{post.reactions.toLocaleString()} reactions</span>
                      <span aria-hidden="true">·</span>
                      <span>{post.comments} comments</span>
                      <span aria-hidden="true">·</span>
                      <span>{post.reposts} reposts</span>
                    </div>

                    {post.promoted ? (
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Active as Thought Leader Ad</span>
                      </div>
                    ) : qualifies ? (
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({ type: 'PROMOTE_ORGANIC_POST', postId: post.id })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0A66C2] hover:bg-[#004182] rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Boost as Thought Leader Ad</span>
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">
                        Below {organicThreshold.toFixed(1)}% benchmark
                      </span>
                    )}
                  </div>

                  {post.promoted && (
                    <div className="text-xs text-emerald-800 bg-emerald-50/70 border border-emerald-200 rounded-md px-3 py-2">
                      Scheduled for paid sponsorship to your target accounts (automatically
                      paused if engagement drops).
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
        )}

        {showCompetitors && (
        <section
          aria-label="Competitor ads"
          className={`${showContent ? 'xl:col-span-6' : ''} bg-white border border-slate-200 rounded-xl overflow-hidden`}
        >
          <div className="p-5 sm:p-6 border-b border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Competitor ads
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ads still running after 45 days are the ones buyers have already seen
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-600 tabular-nums shrink-0">
                <Eye className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                <span>{filteredCompetitorAds.length} active ads</span>
              </div>
            </div>

            {/* Competitor & Format Filter Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Filter by competitor"
                className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
              >
                {COMPETITORS.map((comp) => (
                  <button
                    key={comp}
                    type="button"
                    onClick={() => setCompetitorFilter(comp)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      competitorFilter === comp
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {comp === 'ALL' ? 'All Rivals' : comp}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filter by ad format"
                value={formatFilter}
                onChange={(e) => setFormatFilter(e.target.value as FormatFilter)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0A66C2]"
              >
                {AD_FORMATS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt === 'ALL' ? 'All Ad Formats' : fmt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Competitor Creative Surveillance Feed */}
          <div className="divide-y divide-slate-200">
            {filteredCompetitorAds.map((ad) => {
              const isSustainedWinner = ad.daysActive >= 45;
              const stageTelemetry = stageAccountLookup[ad.targetFunnelStage];

              return (
                <article
                  key={ad.id}
                  className="p-5 hover:bg-slate-50/70 transition-colors space-y-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span className="font-semibold text-slate-900">
                          {ad.competitor}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{ad.format}</span>
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900 leading-snug">
                        {ad.headline}
                      </h3>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`inline-flex items-center gap-1 font-mono text-base font-bold tabular-nums ${
                          isSustainedWinner ? 'text-amber-700' : 'text-slate-700'
                        }`}
                      >
                        {isSustainedWinner && (
                          <Flame
                            className="w-3.5 h-3.5 text-amber-600"
                            aria-hidden="true"
                          />
                        )}
                        <span>{ad.daysActive}d</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {isSustainedWinner ? 'Sustained Winner' : 'Active'}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    <strong className="text-slate-800">Messaging Angle:</strong>{' '}
                    {ad.messagingAngle}
                  </p>

                  {/* Side-by-side Target Account Stage Telemetry Alignment */}
                  <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5 text-xs">
                      <div className="flex items-center gap-1.5 text-slate-800 font-medium">
                        <ShieldAlert
                          className="w-3.5 h-3.5 text-[#0A66C2] shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          Defend <span className="font-mono">{ad.targetFunnelStage}</span>{' '}
                          Stage
                        </span>
                        {stageTelemetry && (
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                            ({stageTelemetry.accounts} accts ·{' '}
                            {stageTelemetry.matched.toLocaleString()} matched)
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 pl-5">
                        {ad.counterPlayIdea}
                      </p>
                    </div>

                    {ad.counterDeployed ? (
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Counter-Ad Scheduled</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({ type: 'DEPLOY_COUNTER_PLAY', adId: ad.id })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:border-[#0A66C2] hover:text-[#0A66C2] rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>Launch Counter-Ad</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}

            {filteredCompetitorAds.length === 0 && (
              <div className="p-8 text-center text-sm text-slate-500">
                No competitor creatives match the selected rival and ad format filters.
              </div>
            )}
          </div>
        </section>
        )}
      </div>
    </div>
  );
}
