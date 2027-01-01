import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Image as ImageIcon,
  Film,
  Clapperboard,
  FolderKanban,
  Users,
  CalendarCheck,
  Palette,
  Briefcase,
  IndianRupee,
  ArrowRight,
  RefreshCw,
  UserCircle2,
} from 'lucide-react';
import { useBranding } from '../../contexts/BrandingContext';
import { api } from '../../lib/api';
import { formatCompactNumber, formatCurrency, formatDate, formatDateTime } from '../../lib/utils';
import { BookingStatusBadge, ConnectionBadge, MetricSourceBadge } from '../../components/StatusBadge';
import type { DashboardOverview } from '../../types';

export const AdminOverviewPage: React.FC = () => {
  const { branding } = useBranding();
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    api
      .getOverview()
      .then(setData)
      .catch((err) => setError(err.message || 'Failed to load dashboard overview.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-56 rounded-xl bg-white/[0.04] animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-white/[0.04] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="glass-panel rounded-2xl p-8 text-center space-y-3">
        <p className="text-sm text-red-300">{error || 'Unable to load dashboard.'}</p>
        <button type="button" onClick={load} className="btn-secondary">
          <RefreshCw className="h-4 w-4" /> Retry
        </button>
      </div>
    );
  }

  const statCards = [
    { label: 'Photos', value: data.counts.photos, sub: `${data.counts.published_photos} published`, icon: ImageIcon, to: '/admin/photos' },
    { label: 'Videos', value: data.counts.videos, sub: `${data.counts.published_videos} published`, icon: Film, to: '/admin/videos' },
    { label: 'Categories', value: data.counts.categories, sub: 'Dynamic filters', icon: FolderKanban, to: '/admin/categories' },
    { label: 'Instagram Reels', value: data.counts.reels, sub: 'Portfolio links', icon: Clapperboard, to: '/admin/reels' },
    { label: 'Customers', value: data.counts.customers, sub: 'Admin-only CRM', icon: Users, to: '/admin/customers' },
    { label: 'New Bookings', value: data.booking_counts.New, sub: `${data.booking_counts.Confirmed} confirmed · ${data.booking_counts.Completed} done`, icon: CalendarCheck, to: '/admin/bookings' },
    { label: 'Recorded Revenue', value: formatCurrency(data.recorded_revenue, branding.currency_symbol), sub: 'Saved payments only', icon: IndianRupee, to: '/admin/analytics' },
    { label: 'Services', value: data.counts.services, sub: `${data.counts.quotations} quotations`, icon: Briefcase, to: '/admin/services' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[var(--brand-accent)]">Dashboard</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">Overview</h1>
          <p className="text-xs text-[#8d8b84] mt-1">
            Last refreshed: {formatDateTime(data.generated_at)}
          </p>
        </div>

        <button type="button" onClick={load} className="btn-secondary text-xs py-2 self-start sm:self-auto">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Big Easy-to-Use Creator Action Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/admin/photos"
          className="rounded-2xl border border-[var(--brand-accent)]/35 bg-gradient-to-br from-[var(--brand-accent)]/15 to-transparent p-5 hover:border-[var(--brand-accent)] transition group"
        >
          <ImageIcon className="h-6 w-6 text-[var(--brand-accent)] mb-3" />
          <p className="font-display text-lg font-bold text-white">+ Add Photos</p>
          <p className="text-xs text-[#b5b3ac] mt-0.5">Upload from phone or PC</p>
        </Link>
        <Link
          to="/admin/videos"
          className="rounded-2xl border border-white/12 bg-white/[0.03] p-5 hover:border-[var(--brand-accent)]/50 transition group"
        >
          <Film className="h-6 w-6 text-[var(--brand-accent)] mb-3" />
          <p className="font-display text-lg font-bold text-white">+ Add Videos</p>
          <p className="text-xs text-[#b5b3ac] mt-0.5">Upload MP4, MOV or WebM</p>
        </Link>
        <Link
          to="/admin/reels"
          className="rounded-2xl border border-white/12 bg-white/[0.03] p-5 hover:border-[var(--brand-accent)]/50 transition group"
        >
          <Clapperboard className="h-6 w-6 text-[var(--brand-accent)] mb-3" />
          <p className="font-display text-lg font-bold text-white">+ Add Reel Link</p>
          <p className="text-xs text-[#b5b3ac] mt-0.5">Paste an Instagram Reel URL</p>
        </Link>
        <Link
          to="/admin/services"
          className="rounded-2xl border border-white/12 bg-white/[0.03] p-5 hover:border-[var(--brand-accent)]/50 transition group"
        >
          <Briefcase className="h-6 w-6 text-[var(--brand-accent)] mb-3" />
          <p className="font-display text-lg font-bold text-white">Edit Prices</p>
          <p className="text-xs text-[#b5b3ac] mt-0.5">Update packages & rates</p>
        </Link>
      </div>

      {/* Simple Creator Quick Guide */}
      <div className="glass-panel rounded-2xl p-5 grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
        <div className="space-y-1">
          <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--brand-accent)]">Step 1 · Open Dashboard</p>
          <p className="text-[#cfcdc5]">Tap <strong className="text-white">UKG.MEDIA</strong> 3 times quickly in the top bar or footer to open your private login.</p>
        </div>
        <div className="space-y-1">
          <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--brand-accent)]">Step 2 · Add Media</p>
          <p className="text-[#cfcdc5]">Tap <strong className="text-white">+ Add Photos</strong> or <strong className="text-white">+ Add Videos</strong>, pick files, choose a category, and tap <strong className="text-white">Publish Now</strong>.</p>
        </div>
        <div className="space-y-1">
          <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--brand-accent)]">Step 3 · Profile & Prices</p>
          <p className="text-[#cfcdc5]">Use <Link to="/admin/profile" className="text-[var(--brand-accent)] underline">Edit Profile</Link> for your photo/bio and <Link to="/admin/services" className="text-[var(--brand-accent)] underline">Services & Pricing</Link> for packages.</p>
        </div>
        <div className="space-y-1">
          <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--brand-accent)]">Step 4 · Bookings & PDFs</p>
          <p className="text-[#cfcdc5]">Check <Link to="/admin/bookings" className="text-[var(--brand-accent)] underline">Bookings</Link> for new clients and <Link to="/admin/quotations" className="text-[var(--brand-accent)] underline">Quotations</Link> to download branded PDFs.</p>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(({ label, value, sub, icon: Icon, to }) => (
          <Link
            key={label}
            to={to}
            className="glass-panel rounded-2xl p-5 hover:border-[var(--brand-accent)]/40 transition group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#9a9891]">{label}</span>
              <Icon className="h-4 w-4 text-[var(--brand-accent)] opacity-80 group-hover:opacity-100" />
            </div>
            <p className="mt-3 font-display text-2xl sm:text-3xl font-bold text-white truncate">{value}</p>
            <p className="mt-1 text-[11px] text-[#7c7a74]">{sub}</p>
          </Link>
        ))}
      </div>

      {/* Recent Bookings & Popular Services */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-panel rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Recent Bookings</h2>
            <Link to="/admin/bookings" className="text-xs text-[var(--brand-accent)] inline-flex items-center gap-1 hover:underline">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {data.recent_bookings.length === 0 ? (
            <p className="text-sm text-[#8d8b84] py-8 text-center">No bookings yet. Customer requests will appear here automatically.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#8d8b84]">
                    <th className="py-2.5 pr-4">Ref</th>
                    <th className="py-2.5 pr-4">Customer</th>
                    <th className="py-2.5 pr-4">Service</th>
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {data.recent_bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-4 font-mono-tech text-xs text-[var(--brand-accent)] whitespace-nowrap">{b.reference}</td>
                      <td className="py-3 pr-4 text-white whitespace-nowrap">{b.customer_name}</td>
                      <td className="py-3 pr-4 text-[#b8b6ae] whitespace-nowrap">{b.service_name_snapshot}</td>
                      <td className="py-3 pr-4 text-[#9a9891] whitespace-nowrap">{formatDate(b.preferred_date)}</td>
                      <td className="py-3 whitespace-nowrap"><BookingStatusBadge status={b.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="glass-panel rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-white">Popular Services</h2>
            {data.popular_services.length === 0 ? (
              <p className="text-xs text-[#8d8b84] py-4">No booking data yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {data.popular_services.map((s) => (
                  <li key={s.name} className="flex items-center justify-between text-sm">
                    <span className="text-[#cfcdc5] truncate pr-2">{s.name}</span>
                    <span className="font-mono-tech text-xs text-[var(--brand-accent)]">{s.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="glass-panel rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-white">External Integrations</h2>
              <Link to="/admin/settings" className="text-xs text-[var(--brand-accent)] hover:underline">Manage</Link>
            </div>
            <div className="space-y-2.5">
              {data.integrations.map((int) => (
                <div key={int.provider} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#c5c3bb] truncate">{int.name}</span>
                  <ConnectionBadge connected={int.connected} label={int.status_label} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Top Reels */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Instagram Reel Performance</h2>
            <p className="text-xs text-[#8d8b84]">Shows only real API metrics or clearly labelled manually entered figures.</p>
          </div>
          <Link to="/admin/reels" className="text-xs text-[var(--brand-accent)] hover:underline">Manage Reels</Link>
        </div>

        {data.top_reels.length === 0 ? (
          <p className="text-sm text-[#8d8b84] py-4">No Reels added yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.top_reels.map((reel) => (
              <div key={reel.id} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-sm text-white truncate">{reel.title}</p>
                  <MetricSourceBadge source={reel.metric_source} />
                </div>
                <div className="flex items-center gap-4 text-xs text-[#9a9891]">
                  <span>Views: <strong className="text-white">{formatCompactNumber(reel.views)}</strong></span>
                  <span>Likes: <strong className="text-white">{formatCompactNumber(reel.likes)}</strong></span>
                  <span>Comments: <strong className="text-white">{formatCompactNumber(reel.comments)}</strong></span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
