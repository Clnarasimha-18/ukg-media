import React, { useEffect, useState } from 'react';
import { BarChart3, Info, RefreshCw } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import { api } from '../../lib/api';
import { useBranding } from '../../contexts/BrandingContext';
import { formatCompactNumber, formatCurrency, formatDateTime } from '../../lib/utils';
import { ConnectionBadge, MetricSourceBadge } from '../../components/StatusBadge';
import type { AnalyticsReport } from '../../types';

export const AdminAnalyticsPage: React.FC = () => {
  const { branding } = useBranding();
  const [range, setRange] = useState('90d');
  const [granularity, setGranularity] = useState<'daily' | 'monthly'>('monthly');
  const [data, setData] = useState<AnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api
      .getAnalytics({ range, granularity })
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [range, granularity]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[var(--brand-accent)]">Reports</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white flex items-center gap-2.5">
            <BarChart3 className="h-7 w-7 text-[var(--brand-accent)]" /> Analytics & Reports
          </h1>
          <p className="text-xs text-[#8d8b84] mt-1">
            {data ? `Last updated: ${formatDateTime(data.last_updated)}` : 'Loading real stored analytics...'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select value={range} onChange={(e) => setRange(e.target.value)} className="input-field w-auto text-xs py-2">
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="365d">Last 12 months</option>
            <option value="all">All time</option>
          </select>
          <select value={granularity} onChange={(e) => setGranularity(e.target.value as any)} className="input-field w-auto text-xs py-2">
            <option value="daily">Daily</option>
            <option value="monthly">Monthly</option>
          </select>
          <button type="button" onClick={load} className="btn-secondary text-xs py-2">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {!data ? (
        <div className="h-64 rounded-2xl bg-white/[0.04] animate-pulse" />
      ) : (
        <>
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-panel rounded-2xl p-5">
              <p className="text-xs text-[#9a9891]">Recorded Paid Revenue</p>
              <p className="mt-2 font-display text-2xl font-bold text-white">
                {formatCurrency(data.revenue_summary.recorded_paid_revenue, branding.currency_symbol)}
              </p>
              <p className="text-[11px] text-[#7c7a74] mt-1">{data.revenue_summary.payment_entries_count} payment entry(ies)</p>
            </div>
            <div className="glass-panel rounded-2xl p-5">
              <p className="text-xs text-[#9a9891]">Total Customers</p>
              <p className="mt-2 font-display text-2xl font-bold text-white">{data.customer_summary.total_customers}</p>
              <p className="text-[11px] text-[#7c7a74] mt-1">{data.customer_summary.new_this_period} new in period</p>
            </div>
            <div className="glass-panel rounded-2xl p-5">
              <p className="text-xs text-[#9a9891]">Repeat Customers</p>
              <p className="mt-2 font-display text-2xl font-bold text-white">{data.customer_summary.repeat_customers}</p>
              <p className="text-[11px] text-[#7c7a74] mt-1">2+ bookings stored</p>
            </div>
            <div className="glass-panel rounded-2xl p-5">
              <p className="text-xs text-[#9a9891]">Instagram API Status</p>
              <div className="mt-2.5">
                <ConnectionBadge connected={data.reel_metrics.has_meta_api} />
              </div>
              <p className="text-[11px] text-[#7c7a74] mt-1.5">{data.reel_metrics.manual_reels_count} manual · {data.reel_metrics.api_reels_count} API</p>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-panel rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold text-white">Bookings & Revenue Over Time</h2>
              {data.bookings_over_time.length === 0 ? (
                <div className="h-60 flex items-center justify-center text-sm text-[#8d8b84] text-center">
                  Not enough booking or payment data in this date range yet.
                </div>
              ) : (
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.bookings_over_time}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="period" stroke="#8d8b84" fontSize={11} />
                      <YAxis stroke="#8d8b84" fontSize={11} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{ background: '#111115', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, fontSize: 12 }}
                      />
                      <Area type="monotone" dataKey="bookings" stroke="#d49b3e" fill="#d49b3e" fillOpacity={0.2} name="Bookings" />
                      <Area type="monotone" dataKey="confirmed" stroke="#34d399" fill="#34d399" fillOpacity={0.12} name="Confirmed/Done" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="glass-panel rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold text-white">Bookings by Status</h2>
              {data.bookings_by_status.every((x) => x.count === 0) ? (
                <div className="h-60 flex items-center justify-center text-sm text-[#8d8b84]">No bookings recorded in this period.</div>
              ) : (
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.bookings_by_status}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="status" stroke="#8d8b84" fontSize={11} />
                      <YAxis stroke="#8d8b84" fontSize={11} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{ background: '#111115', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, fontSize: 12 }}
                      />
                      <Bar dataKey="count" fill="#d49b3e" radius={[6, 6, 0, 0]} name="Bookings" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Categories & Services */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-panel rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold text-white">Portfolio by Category</h2>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.category_breakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="name" stroke="#8d8b84" fontSize={10} interval={0} angle={-18} textAnchor="end" height={50} />
                    <YAxis stroke="#8d8b84" fontSize={11} allowDecimals={false} />
                    <Tooltip contentStyle={{ background: '#111115', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, fontSize: 12 }} />
                    <Bar dataKey="photos" fill="#d49b3e" stackId="a" name="Photos" />
                    <Bar dataKey="videos" fill="#60a5fa" stackId="a" name="Videos" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold text-white">Popular Services</h2>
              {data.popular_services.length === 0 ? (
                <p className="text-sm text-[#8d8b84] py-8 text-center">No booking records yet.</p>
              ) : (
                <div className="space-y-3">
                  {data.popular_services.map((s) => (
                    <div key={s.name} className="flex items-center justify-between border-b border-white/[0.06] pb-2.5 text-sm">
                      <span className="text-white">{s.name}</span>
                      <span className="font-mono-tech text-xs text-[#b8b6ae]">
                        {s.bookings} booking(s) · {formatCurrency(s.revenue, branding.currency_symbol)} paid
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Instagram Reel Analytics Integrity Section */}
          <div className="glass-panel rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-white">Instagram Reel Analytics</h2>
              <ConnectionBadge connected={data.reel_metrics.has_meta_api} />
            </div>

            {!data.reel_metrics.has_meta_api && (
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3.5 text-xs text-amber-100 flex items-start gap-2.5">
                <Info className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  Official Meta Instagram Graph API is <strong>not connected</strong>. Follower growth, live reach, and automated Reel insights are unavailable until Meta credentials and permissions are configured. Only genuine manually entered figures are shown below.
                </span>
              </div>
            )}

            {data.reel_metrics.items.length === 0 ? (
              <p className="text-sm text-[#8d8b84] py-4">No Reels added yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 uppercase tracking-wider text-[#8d8b84]">
                      <th className="py-2.5 pr-4">Reel</th>
                      <th className="py-2.5 pr-4">Source</th>
                      <th className="py-2.5 pr-4">Views</th>
                      <th className="py-2.5 pr-4">Likes</th>
                      <th className="py-2.5 pr-4">Comments</th>
                      <th className="py-2.5">Reach</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {data.reel_metrics.items.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 pr-4 font-medium text-white">{r.title}</td>
                        <td className="py-3 pr-4"><MetricSourceBadge source={r.metric_source} /></td>
                        <td className="py-3 pr-4 font-mono-tech">{formatCompactNumber(r.views)}</td>
                        <td className="py-3 pr-4 font-mono-tech">{formatCompactNumber(r.likes)}</td>
                        <td className="py-3 pr-4 font-mono-tech">{formatCompactNumber(r.comments)}</td>
                        <td className="py-3 font-mono-tech">{formatCompactNumber(r.reach)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
