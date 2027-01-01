import React, { useEffect, useState } from 'react';
import { CalendarCheck, Search, MessageCircle, Mail, Trash2, X, Plus, History, IndianRupee } from 'lucide-react';
import { api } from '../../lib/api';
import { useBranding } from '../../contexts/BrandingContext';
import { useToast } from '../../contexts/ToastContext';
import { buildWhatsAppLink, formatCurrency, formatDate, formatDateTime } from '../../lib/utils';
import { BookingStatusBadge } from '../../components/StatusBadge';
import { ConfirmModal } from '../../components/ConfirmModal';
import type { Booking, BookingStatus } from '../../types';

const STATUSES: BookingStatus[] = ['New', 'Contacted', 'Confirmed', 'Completed', 'Cancelled'];

export const AdminBookingsPage: React.FC = () => {
  const { branding } = useBranding();
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'date_asc' | 'paid_desc'>('newest');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;
  const [selected, setSelected] = useState<Booking | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Booking | null>(null);

  // Payment entry form
  const [payForm, setPayForm] = useState({ amount: '', method: 'UPI / Bank Transfer', reference_note: '' });
  const [addingPayment, setAddingPayment] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const list = await api.getAdminBookings({ status: filterStatus, search: search.trim() || undefined });
      setBookings(list);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filterStatus]);

  const openDetail = async (id: string) => {
    try {
      const full = await api.getAdminBooking(id);
      setSelected(full);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const updated = await api.updateBooking(selected.id, {
        status: selected.status,
        preferred_date: selected.preferred_date,
        location: selected.location,
        event_name: selected.event_name,
        private_notes: selected.private_notes,
        agreed_price_snapshot: selected.agreed_price_snapshot,
      });
      setSelected(updated);
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      showToast('Booking updated and history recorded.', 'success');
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !payForm.amount) return;
    setAddingPayment(true);
    try {
      const updated = await api.recordPayment(selected.id, {
        amount: Number(payForm.amount),
        method: payForm.method,
        reference_note: payForm.reference_note,
      });
      setSelected(updated);
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setPayForm({ amount: '', method: 'UPI / Bank Transfer', reference_note: '' });
      showToast('Payment recorded. Revenue analytics updated.', 'success');
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setAddingPayment(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[var(--brand-accent)]">Operations</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-white flex items-center gap-2.5">
          <CalendarCheck className="h-7 w-7 text-[var(--brand-accent)]" /> Bookings
        </h1>
        <p className="text-xs text-[#8d8b84] mt-1">
          Manage customer inquiries, status changes, rescheduling, private notes, and recorded payments.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-[#8d8b84] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Search ref, customer, email, location..."
            className="input-field pl-10 text-sm"
          />
        </div>
        <select value={filterStatus} onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }} className="input-field w-full sm:w-auto text-sm">
          <option value="all">All Statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={sortBy} onChange={(e) => { setSortBy(e.target.value as any); setPage(1); }} className="input-field w-full sm:w-auto text-sm">
          <option value="newest">Newest First</option>
          <option value="date_asc">Event Date Soonest</option>
          <option value="paid_desc">Highest Paid</option>
        </select>
        <button type="button" onClick={() => { setPage(1); load(); }} className="btn-secondary text-sm">Search</button>
      </div>

      <div className="glass-panel rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#8d8b84]">Loading bookings...</div>
        ) : bookings.length === 0 ? (
          <div className="p-14 text-center space-y-2">
            <p className="font-display text-lg font-semibold text-white">No bookings found</p>
            <p className="text-sm text-[#8d8b84]">Submissions from the public Book Now page appear here automatically.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#8d8b84]">
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Service / Event</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Agreed / Paid</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {[...bookings]
                  .sort((a, b) => {
                    if (sortBy === 'date_asc') return a.preferred_date.localeCompare(b.preferred_date);
                    if (sortBy === 'paid_desc') return Number(b.paid_amount || 0) - Number(a.paid_amount || 0);
                    return b.created_at.localeCompare(a.created_at);
                  })
                  .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                  .map((b) => (
                  <tr key={b.id} className="hover:bg-white/[0.025]">
                    <td className="py-3.5 px-4 font-mono-tech text-xs text-[var(--brand-accent)] whitespace-nowrap">{b.reference}</td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="text-white font-medium">{b.customer_name}</p>
                      <p className="text-[11px] text-[#8d8b84]">{b.phone}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-[#e0ded6] whitespace-nowrap">{b.service_name_snapshot}</p>
                      <p className="text-[11px] text-[#8d8b84] truncate max-w-[200px]">{b.event_name}</p>
                    </td>
                    <td className="py-3.5 px-4 text-[#b8b6ae] whitespace-nowrap">{formatDate(b.preferred_date)}</td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                      <p className="text-white">{b.agreed_price_snapshot !== null ? formatCurrency(b.agreed_price_snapshot, branding.currency_symbol) : 'Not quoted'}</p>
                      <p className="text-emerald-400">Paid: {formatCurrency(b.paid_amount, branding.currency_symbol)}</p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap"><BookingStatusBadge status={b.status} /></td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button type="button" onClick={() => openDetail(b.id)} className="rounded-lg border border-white/12 px-3 py-1.5 text-xs text-white hover:bg-white/10">
                          Manage
                        </button>
                        <button type="button" onClick={() => setDeleteTarget(b)} className="rounded-lg border border-red-500/25 p-1.5 text-red-400 hover:bg-red-500/15">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {bookings.length > PAGE_SIZE && (
        <div className="flex items-center justify-center gap-3">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-secondary text-xs py-1.5">
            Previous
          </button>
          <span className="font-mono-tech text-xs text-[#9a9891]">
            Page {page} of {Math.ceil(bookings.length / PAGE_SIZE)}
          </span>
          <button
            type="button"
            disabled={page >= Math.ceil(bookings.length / PAGE_SIZE)}
            onClick={() => setPage((p) => p + 1)}
            className="btn-secondary text-xs py-1.5"
          >
            Next
          </button>
        </div>
      )}

      {/* Booking Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={() => setSelected(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border border-white/12 bg-[#111115] p-6 space-y-6"
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <p className="font-mono-tech text-xs text-[var(--brand-accent)]">{selected.reference}</p>
                <h2 className="font-display text-2xl font-bold text-white">{selected.customer_name}</h2>
                <p className="text-xs text-[#9a9891] mt-0.5">{selected.service_name_snapshot}{selected.package_name_snapshot ? ` · ${selected.package_name_snapshot}` : ''}</p>
              </div>
              <div className="flex items-center gap-2">
                {buildWhatsAppLink(selected.whatsapp || selected.phone, `Hi ${selected.customer_name}, regarding your booking ${selected.reference} with ${branding.brand_name}:`) && (
                  <a
                    href={buildWhatsAppLink(selected.whatsapp || selected.phone, `Hi ${selected.customer_name}, regarding your booking ${selected.reference} with ${branding.brand_name}:`)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary text-xs py-1.5 px-3"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-400" /> WhatsApp
                  </a>
                )}
                <a href={`mailto:${selected.email}?subject=Booking ${selected.reference}`} className="btn-secondary text-xs py-1.5 px-3">
                  <Mail className="h-3.5 w-3.5" /> Email
                </a>
                <button type="button" onClick={() => setSelected(null)} className="rounded-lg p-1.5 text-white/50 hover:bg-white/10"><X className="h-4 w-4" /></button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form onSubmit={handleSaveBooking} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#9a9891] mb-1">Status</label>
                    <select
                      value={selected.status}
                      onChange={(e) => setSelected({ ...selected, status: e.target.value as BookingStatus })}
                      className="input-field text-sm"
                    >
                      {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#9a9891] mb-1">Preferred Date</label>
                    <input
                      type="date"
                      value={selected.preferred_date}
                      onChange={(e) => setSelected({ ...selected, preferred_date: e.target.value })}
                      className="input-field text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9a9891] mb-1">Agreed Price ({branding.currency_symbol})</label>
                    <input
                      type="number"
                      min={0}
                      value={selected.agreed_price_snapshot ?? ''}
                      onChange={(e) => setSelected({ ...selected, agreed_price_snapshot: e.target.value === '' ? null : Number(e.target.value) })}
                      placeholder="Set agreed rate"
                      className="input-field text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9a9891] mb-1">Location</label>
                    <input value={selected.location} onChange={(e) => setSelected({ ...selected, location: e.target.value })} className="input-field text-sm" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#9a9891] mb-1">Event / Subject</label>
                  <input value={selected.event_name} onChange={(e) => setSelected({ ...selected, event_name: e.target.value })} className="input-field text-sm" />
                </div>

                <div className="rounded-xl border border-white/10 bg-black/30 p-3 text-xs space-y-1 text-[#b8b6ae]">
                  <p><strong className="text-white">Email:</strong> {selected.email} · <strong className="text-white">Phone:</strong> {selected.phone}</p>
                  {selected.description && <p><strong className="text-white">Notes:</strong> {selected.description}</p>}
                  {selected.special_requirements && <p><strong className="text-white">Requirements:</strong> {selected.special_requirements}</p>}
                </div>

                <div>
                  <label className="block text-xs text-amber-300 mb-1">Private Admin Notes (never visible publicly)</label>
                  <textarea
                    rows={3}
                    value={selected.private_notes}
                    onChange={(e) => setSelected({ ...selected, private_notes: e.target.value })}
                    className="input-field text-sm"
                    placeholder="Internal follow-up notes, call summary..."
                  />
                </div>

                <button type="submit" disabled={saving} className="btn-primary w-full py-2.5">
                  {saving ? 'Saving...' : 'Save Booking Changes'}
                </button>
              </form>

              <div className="space-y-5">
                {/* Record Real Payments */}
                <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
                      <IndianRupee className="h-4 w-4 text-[var(--brand-accent)]" /> Recorded Payments
                    </h3>
                    <span className="font-mono-tech text-xs text-emerald-400">
                      Total Paid: {formatCurrency(selected.paid_amount, branding.currency_symbol)}
                    </span>
                  </div>

                  <form onSubmit={handleRecordPayment} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="number"
                      min={1}
                      step="0.01"
                      required
                      placeholder={`Amount (${branding.currency_symbol})`}
                      value={payForm.amount}
                      onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                      className="input-field text-xs py-2"
                    />
                    <input
                      placeholder="Method (UPI/Cash)"
                      value={payForm.method}
                      onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}
                      className="input-field text-xs py-2"
                    />
                    <button type="submit" disabled={addingPayment} className="btn-primary text-xs py-2">
                      <Plus className="h-3.5 w-3.5" /> Record
                    </button>
                  </form>

                  <div className="max-h-32 overflow-y-auto space-y-1.5">
                    {(selected.payments || []).length === 0 ? (
                      <p className="text-[11px] text-[#7c7a74]">No payments recorded yet. Unconfirmed bookings are never counted as revenue.</p>
                    ) : (
                      selected.payments?.map((p) => (
                        <div key={p.id} className="flex items-center justify-between rounded-lg bg-black/35 px-3 py-1.5 text-xs">
                          <span className="text-emerald-300 font-medium">{formatCurrency(p.amount, branding.currency_symbol)} · {p.method}</span>
                          <span className="text-[#7c7a74]">{formatDate(p.paid_at)}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Status History Log */}
                <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
                  <h3 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
                    <History className="h-4 w-4 text-[var(--brand-accent)]" /> Status & Change History
                  </h3>
                  <div className="max-h-48 overflow-y-auto space-y-2">
                    {(selected.history || []).map((h) => (
                      <div key={h.id} className="border-l-2 border-[var(--brand-accent)]/50 pl-3 py-0.5 text-xs">
                        <p className="text-white">{h.note}</p>
                        <p className="text-[10px] text-[#7c7a74]">
                          {h.old_status ? `${h.old_status} → ` : ''}{h.new_status} · {h.changed_by} · {formatDateTime(h.created_at)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Booking?"
        description={`Delete booking ${deleteTarget?.reference} (${deleteTarget?.customer_name})?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await api.deleteBooking(deleteTarget.id);
            showToast('Booking deleted.', 'success');
            setDeleteTarget(null);
            await load();
          } catch (err: any) {
            showToast(err.message, 'error');
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
