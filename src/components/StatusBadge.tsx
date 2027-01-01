import React from 'react';
import type { BookingStatus, MetricSource, PublishStatus } from '../types';

export const PublishBadge: React.FC<{ status: PublishStatus }> = ({ status }) => {
  const isPublished = status === 'published';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${
        isPublished
          ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/30'
          : 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${isPublished ? 'bg-emerald-400' : 'bg-zinc-400'}`} />
      {isPublished ? 'Published' : 'Draft'}
    </span>
  );
};

export const BookingStatusBadge: React.FC<{ status: BookingStatus }> = ({ status }) => {
  const styles: Record<BookingStatus, string> = {
    New: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    Contacted: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    Confirmed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    Completed: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    Cancelled: 'bg-red-500/15 text-red-300 border-red-500/30',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${styles[status] || styles.New}`}>
      {status}
    </span>
  );
};

export const MetricSourceBadge: React.FC<{ source: MetricSource }> = ({ source }) => {
  if (source === 'meta_api') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-emerald-300">
        Meta API
      </span>
    );
  }
  if (source === 'manual') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-amber-300">
        Manually Entered
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#9a9891]">
      No Metrics
    </span>
  );
};

export const ConnectionBadge: React.FC<{ connected: boolean; label?: string }> = ({ connected, label }) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
        connected
          ? 'border-emerald-500/30 bg-emerald-500/12 text-emerald-300'
          : 'border-amber-500/30 bg-amber-500/12 text-amber-300'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
      {label || (connected ? 'Connected' : 'Not Connected')}
    </span>
  );
};
