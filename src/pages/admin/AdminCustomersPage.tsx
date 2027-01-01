import React, { useEffect, useState } from 'react';
import { Users, Plus, Search, MessageCircle, Mail, Edit3, Trash2, X } from 'lucide-react';
import { api } from '../../lib/api';
import { useBranding } from '../../contexts/BrandingContext';
import { useToast } from '../../contexts/ToastContext';
import { buildWhatsAppLink, formatCurrency, formatDate } from '../../lib/utils';
import { BookingStatusBadge } from '../../components/StatusBadge';
import { ConfirmModal } from '../../components/ConfirmModal';
import type { Customer } from '../../types';

export const AdminCustomersPage: React.FC = () => {
  const { branding } = useBranding();
  const { showToast } = useToast();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Customer> | null>(null);
  const [viewing, setViewing] = useState<Customer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async (q?: string) => {
    setLoading(true);
    try {
      setCustomers(await api.getAdminCustomers(q));
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openProfile = async (id: string) => {
    try {
      setViewing(await api.getAdminCustomer(id));
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.name?.trim()) return;
    setSaving(true);
    try {
      if (editing.id) {
        await api.updateCustomer(editing.id, editing);
        showToast('Customer updated.', 'success');
      } else {
        await api.createCustomer(editing);
        showToast('Customer added.', 'success');
      }
      setEditing(null);
      await load(search);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[var(--brand-accent)]">CRM (Admin Only)</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white flex items-center gap-2.5">
            <Users className="h-7 w-7 text-[var(--brand-accent)]" /> Customers
          </h1>
          <p className="text-xs text-[#8d8b84] mt-1">Private customer contact records, booking history, and internal notes.</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({ name: '', phone: '', whatsapp: '', email: '', private_notes: '' })}
          className="btn-primary self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" /> Add Customer
        </button>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-[#8d8b84] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load(search)}
            placeholder="Search name, phone, email..."
            className="input-field pl-10 text-sm"
          />
        </div>
        <button type="button" onClick={() => load(search)} className="btn-secondary text-sm">Search</button>
      </div>

      <div className="glass-panel rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#8d8b84]">Loading customers...</div>
        ) : customers.length === 0 ? (
          <div className="p-14 text-center space-y-2">
            <p className="font-display text-lg font-semibold text-white">No customers yet</p>
            <p className="text-sm text-[#8d8b84]">Customers are created automatically from bookings or added manually above.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#8d8b84]">
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Bookings</th>
                  <th className="py-3 px-4">Total Paid</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-white/[0.025]">
                    <td className="py-3.5 px-4">
                      <button type="button" onClick={() => openProfile(c.id)} className="text-left font-medium text-white hover:text-[var(--brand-accent)]">
                        {c.name}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#b5b3ac]">
                      <p>{c.email || '—'}</p>
                      <p>{c.phone || '—'}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono-tech text-xs text-white">{c.booking_count ?? 0}</td>
                    <td className="py-3.5 px-4 font-mono-tech text-xs text-emerald-400">
                      {formatCurrency(c.total_paid ?? 0, branding.currency_symbol)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {buildWhatsAppLink(c.whatsapp || c.phone, `Hi ${c.name},`) && (
                          <a href={buildWhatsAppLink(c.whatsapp || c.phone, `Hi ${c.name},`)} target="_blank" rel="noreferrer" className="rounded-lg border border-white/10 p-1.5 text-emerald-400 hover:bg-white/10">
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <button type="button" onClick={() => setEditing(c)} className="rounded-lg border border-white/10 p-1.5 text-white hover:bg-white/10"><Edit3 className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => setDeleteTarget(c)} className="rounded-lg border border-red-500/25 p-1.5 text-red-400 hover:bg-red-500/15"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={() => setEditing(null)}>
          <form onSubmit={handleSave} onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-white/12 bg-[#111115] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">{editing.id ? 'Edit Customer' : 'Add Customer'}</h2>
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg p-1 text-white/50 hover:bg-white/10"><X className="h-4 w-4" /></button>
            </div>
            <input required placeholder="Full Name *" value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="input-field" />
            <input type="email" placeholder="Email" value={editing.email || ''} onChange={(e) => setEditing({ ...editing, email: e.target.value })} className="input-field" />
            <input placeholder="Phone" value={editing.phone || ''} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} className="input-field" />
            <input placeholder="WhatsApp Number" value={editing.whatsapp || ''} onChange={(e) => setEditing({ ...editing, whatsapp: e.target.value })} className="input-field" />
            <textarea rows={3} placeholder="Private admin notes..." value={editing.private_notes || ''} onChange={(e) => setEditing({ ...editing, private_notes: e.target.value })} className="input-field" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Profile & Booking History Modal */}
      {viewing && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={() => setViewing(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-white/12 bg-[#111115] p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">{viewing.name}</h2>
                <p className="text-xs text-[#9a9891] mt-1">{viewing.email} · {viewing.phone}</p>
              </div>
              <button type="button" onClick={() => setViewing(null)} className="rounded-lg p-1.5 text-white/50 hover:bg-white/10"><X className="h-4 w-4" /></button>
            </div>

            <div className="flex gap-2">
              {viewing.email && (
                <a href={`mailto:${viewing.email}`} className="btn-secondary text-xs py-1.5 px-3"><Mail className="h-3.5 w-3.5" /> Email</a>
              )}
              {buildWhatsAppLink(viewing.whatsapp || viewing.phone, `Hi ${viewing.name},`) && (
                <a href={buildWhatsAppLink(viewing.whatsapp || viewing.phone, `Hi ${viewing.name},`)} target="_blank" rel="noreferrer" className="btn-secondary text-xs py-1.5 px-3">
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-400" /> WhatsApp
                </a>
              )}
            </div>

            {viewing.private_notes && (
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-3 text-xs text-amber-100">
                <strong className="block mb-1 text-amber-300">Private Notes:</strong>
                {viewing.private_notes}
              </div>
            )}

            <div className="space-y-2.5">
              <h3 className="font-display text-sm font-semibold text-white">Previous Bookings ({viewing.bookings?.length || 0})</h3>
              {(viewing.bookings || []).length === 0 ? (
                <p className="text-xs text-[#8d8b84]">No bookings recorded for this customer yet.</p>
              ) : (
                viewing.bookings?.map((b) => (
                  <div key={b.id} className="rounded-xl border border-white/10 bg-black/30 p-3.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-white">{b.service_name_snapshot} — {b.event_name}</p>
                      <p className="text-[11px] text-[#8d8b84]">{b.reference} · {formatDate(b.preferred_date)} · {b.location}</p>
                    </div>
                    <BookingStatusBadge status={b.status} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Customer?"
        description={`Delete "${deleteTarget?.name}"? Existing bookings will remain safely preserved.`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await api.deleteCustomer(deleteTarget.id);
            showToast('Customer deleted.', 'success');
            setDeleteTarget(null);
            await load(search);
          } catch (err: any) {
            showToast(err.message, 'error');
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
