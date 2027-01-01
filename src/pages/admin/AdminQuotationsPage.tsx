import React, { useEffect, useState } from 'react';
import { FileText, Plus, Download, Trash2, Edit3, X, MessageCircle, Mail, Eye } from 'lucide-react';
import { api } from '../../lib/api';
import { useBranding } from '../../contexts/BrandingContext';
import { useToast } from '../../contexts/ToastContext';
import { exportQuotationPdf } from '../../lib/pdf';
import { buildWhatsAppLink, formatCurrency, formatDate } from '../../lib/utils';
import { ConfirmModal } from '../../components/ConfirmModal';
import type { Customer, Quotation, QuotationLineItem, ServiceItem } from '../../types';

function emptyLine(): QuotationLineItem {
  return { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, description: '', quantity: 1, unit_price: 0, total: 0 };
}

export const AdminQuotationsPage: React.FC = () => {
  const { branding } = useBranding();
  const { showToast } = useToast();
  const [quotes, setQuotes] = useState<Quotation[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Quotation> | null>(null);
  const [previewing, setPreviewing] = useState<Quotation | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Quotation | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [q, c, s] = await Promise.all([api.getAdminQuotations(), api.getAdminCustomers(), api.getAdminServices()]);
      setQuotes(q);
      setCustomers(c);
      setServices(s);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing({
      customer_id: null,
      customer_name: '',
      customer_email: '',
      customer_phone: '',
      items: [emptyLine()],
      discount_amount: 0,
      additional_charges: 0,
      description: '',
      terms: '50% advance to confirm date. Balance due on final delivery.',
      valid_until: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      status: 'draft',
    });
  };

  const items = editing?.items || [];
  const subtotal = items.reduce((sum, it) => sum + Number(it.quantity || 0) * Number(it.unit_price || 0), 0);
  const total = Math.max(0, subtotal - Number(editing?.discount_amount || 0) + Number(editing?.additional_charges || 0));

  const updateItem = (idx: number, patch: Partial<QuotationLineItem>) => {
    if (!editing) return;
    const next = [...items];
    const merged = { ...next[idx], ...patch };
    merged.total = Number(merged.quantity || 0) * Number(merged.unit_price || 0);
    next[idx] = merged;
    setEditing({ ...editing, items: next });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.customer_name?.trim()) return;
    setSaving(true);
    try {
      if (editing.id) {
        await api.updateQuotation(editing.id, editing);
        showToast('Quotation updated.', 'success');
      } else {
        await api.createQuotation(editing);
        showToast('Quotation saved.', 'success');
      }
      setEditing(null);
      await load();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportPdf = async (q: Quotation) => {
    try {
      await exportQuotationPdf(q, branding);
      showToast(`Exported ${q.quote_number}.pdf`, 'success');
    } catch (err: any) {
      showToast(err.message || 'PDF generation failed.', 'error');
    }
  };

  const handleDeliver = async (q: Quotation, channel: 'email' | 'whatsapp') => {
    try {
      await api.deliverQuotation(q.id, channel);
      showToast(`Quotation sent via ${channel}.`, 'success');
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[var(--brand-accent)]">Billing & Proposals</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white flex items-center gap-2.5">
            <FileText className="h-7 w-7 text-[var(--brand-accent)]" /> Quotations
          </h1>
          <p className="text-xs text-[#8d8b84] mt-1">
            Build itemized quotes with automatic totals and export branded PDFs using your current logo and business name.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary self-start sm:self-auto">
          <Plus className="h-4 w-4" /> New Quotation
        </button>
      </div>

      {loading ? (
        <div className="p-10 text-center text-sm text-[#8d8b84]">Loading quotations...</div>
      ) : quotes.length === 0 ? (
        <div className="glass-panel rounded-2xl p-14 text-center space-y-2">
          <p className="font-display text-lg font-semibold text-white">No quotations yet</p>
          <p className="text-sm text-[#8d8b84]">Create your first quotation to preview and export a branded PDF proposal.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {quotes.map((q) => {
            const waLink = buildWhatsAppLink(
              q.customer_phone,
              `Hi ${q.customer_name}, here is your quotation ${q.quote_number} from ${branding.brand_name} totaling ${formatCurrency(q.total_amount, branding.currency_symbol)}.`
            );
            return (
              <div key={q.id} className="glass-panel rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-mono-tech text-xs text-[var(--brand-accent)]">{q.quote_number}</span>
                    <h3 className="font-display text-lg font-semibold text-white">{q.customer_name}</h3>
                    <span className="rounded-full border border-white/12 bg-white/5 px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-[#cfcdc5]">
                      {q.status}
                    </span>
                    <span className="rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-0.5 text-[10px] text-amber-300">
                      Delivery: {q.delivery_status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-[#9a9891]">
                    {q.items.length} item(s) · Valid until: {formatDate(q.valid_until)} · Total:{' '}
                    <strong className="text-white">{formatCurrency(q.total_amount, branding.currency_symbol)}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => setPreviewing(q)} className="btn-secondary text-xs py-2 px-3">
                    <Eye className="h-3.5 w-3.5" /> Preview
                  </button>
                  <button type="button" onClick={() => handleExportPdf(q)} className="btn-primary text-xs py-2 px-3.5">
                    <Download className="h-3.5 w-3.5" /> Export PDF
                  </button>
                  <button type="button" onClick={() => handleDeliver(q, 'email')} className="btn-secondary text-xs py-2 px-3" title="Requires Resend API configured">
                    <Mail className="h-3.5 w-3.5" /> Send Email
                  </button>
                  {waLink ? (
                    <a href={waLink} target="_blank" rel="noreferrer" className="btn-secondary text-xs py-2 px-3">
                      <MessageCircle className="h-3.5 w-3.5 text-emerald-400" /> WhatsApp Chat
                    </a>
                  ) : (
                    <button type="button" onClick={() => handleDeliver(q, 'whatsapp')} className="btn-secondary text-xs py-2 px-3">
                      <MessageCircle className="h-3.5 w-3.5" /> Send WA
                    </button>
                  )}
                  <button type="button" onClick={() => setEditing(JSON.parse(JSON.stringify(q)))} className="rounded-lg border border-white/10 p-2 text-white hover:bg-white/10">
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => setDeleteTarget(q)} className="rounded-lg border border-red-500/25 p-2 text-red-400 hover:bg-red-500/15">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={() => setEditing(null)}>
          <form onSubmit={handleSave} onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border border-white/12 bg-[#111115] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">{editing.id ? 'Edit Quotation' : 'New Quotation'}</h2>
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg p-1.5 text-white/50 hover:bg-white/10"><X className="h-4 w-4" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#9a9891] mb-1">Select Existing Customer (optional)</label>
                <select
                  value={editing.customer_id || ''}
                  onChange={(e) => {
                    const c = customers.find((x) => x.id === e.target.value);
                    if (c) {
                      setEditing({
                        ...editing,
                        customer_id: c.id,
                        customer_name: c.name,
                        customer_email: c.email,
                        customer_phone: c.whatsapp || c.phone,
                      });
                    } else {
                      setEditing({ ...editing, customer_id: null });
                    }
                  }}
                  className="input-field text-sm"
                >
                  <option value="">Manual entry...</option>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.email || c.phone})</option>)}
                </select>
              </div>
              <input required placeholder="Customer Name *" value={editing.customer_name || ''} onChange={(e) => setEditing({ ...editing, customer_name: e.target.value })} className="input-field text-sm" />
              <input placeholder="Customer Email" value={editing.customer_email || ''} onChange={(e) => setEditing({ ...editing, customer_email: e.target.value })} className="input-field text-sm" />
              <input placeholder="Customer Phone / WhatsApp" value={editing.customer_phone || ''} onChange={(e) => setEditing({ ...editing, customer_phone: e.target.value })} className="input-field text-sm" />
              <input type="date" value={editing.valid_until || ''} onChange={(e) => setEditing({ ...editing, valid_until: e.target.value })} className="input-field text-sm" />
            </div>

            {/* Line Items */}
            <div className="space-y-3 border-t border-white/10 pt-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-white">Line Items</h3>
                <button type="button" onClick={() => setEditing({ ...editing, items: [...items, emptyLine()] })} className="btn-secondary text-xs py-1.5 px-3">
                  <Plus className="h-3.5 w-3.5" /> Add Item
                </button>
              </div>
              {items.map((it, idx) => (
                <div key={it.id} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    list="svc-options"
                    placeholder="Service / deliverable description"
                    value={it.description}
                    onChange={(e) => updateItem(idx, { description: e.target.value })}
                    className="input-field col-span-12 sm:col-span-6 text-xs"
                    required
                  />
                  <input
                    type="number"
                    min={1}
                    value={it.quantity}
                    onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })}
                    className="input-field col-span-4 sm:col-span-2 text-xs"
                    placeholder="Qty"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={it.unit_price}
                    onChange={(e) => updateItem(idx, { unit_price: Number(e.target.value) })}
                    className="input-field col-span-6 sm:col-span-3 text-xs"
                    placeholder="Rate"
                  />
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, items: items.filter((_, i) => i !== idx) })}
                    className="col-span-2 sm:col-span-1 rounded-lg border border-red-500/25 p-2 text-red-400 hover:bg-red-500/15 flex justify-center"
                    disabled={items.length <= 1}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <datalist id="svc-options">
                {services.map((s) => <option key={s.id} value={s.name} />)}
              </datalist>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-white/10 pt-4">
              <div className="space-y-3">
                <textarea rows={2} placeholder="Quotation summary / notes" value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="input-field text-xs" />
                <textarea rows={2} placeholder="Terms & conditions" value={editing.terms || ''} onChange={(e) => setEditing({ ...editing, terms: e.target.value })} className="input-field text-xs" />
              </div>
              <div className="rounded-xl border border-white/10 bg-black/35 p-4 space-y-2.5 text-sm">
                <div className="flex justify-between text-[#b5b3ac]">
                  <span>Subtotal</span>
                  <span className="font-mono-tech">{formatCurrency(subtotal, branding.currency_symbol)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#b5b3ac] text-xs">Discount</span>
                  <input
                    type="number"
                    min={0}
                    value={editing.discount_amount ?? 0}
                    onChange={(e) => setEditing({ ...editing, discount_amount: Number(e.target.value || 0) })}
                    className="input-field w-28 py-1 text-right text-xs"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#b5b3ac] text-xs">Additional Charges</span>
                  <input
                    type="number"
                    min={0}
                    value={editing.additional_charges ?? 0}
                    onChange={(e) => setEditing({ ...editing, additional_charges: Number(e.target.value || 0) })}
                    className="input-field w-28 py-1 text-right text-xs"
                  />
                </div>
                <div className="flex justify-between border-t border-white/10 pt-2.5 text-base font-bold text-white">
                  <span>Final Total</span>
                  <span className="font-mono-tech text-[var(--brand-accent)]">{formatCurrency(total, branding.currency_symbol)}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
              <button type="button" onClick={() => setEditing(null)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Quotation'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Branded Quotation Preview Modal */}
      {previewing && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setPreviewing(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#f8f7f4] text-[#141418] shadow-2xl"
          >
            {/* Header Band matching exported PDF */}
            <div className="bg-[#0c0c0e] text-[#f5f4f0] p-6 sm:p-8 flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                {branding.logo_url && (
                  <img
                    src={branding.logo_url}
                    alt={branding.brand_name}
                    className="h-10 w-auto max-w-[110px] object-contain"
                  />
                )}
                <div>
                  <h2 className="font-display text-xl font-bold tracking-wide">{branding.brand_name || 'UKG.MEDIA'}</h2>
                  <p className="text-xs text-[#b5b3ac]">{branding.tagline}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-widest text-[#d49b3e]">Quotation</p>
                <p className="font-mono-tech text-base font-bold">{previewing.quote_number}</p>
                <p className="text-[11px] text-[#9a9891]">Issued: {formatDate(previewing.created_at)}</p>
                {previewing.valid_until && (
                  <p className="text-[11px] text-[#9a9891]">Valid Until: {formatDate(previewing.valid_until)}</p>
                )}
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="font-semibold uppercase tracking-wider text-zinc-500 mb-1">Prepared For</p>
                  <p className="font-display text-sm font-bold text-zinc-900">{previewing.customer_name}</p>
                  {previewing.customer_email && <p className="text-zinc-600">{previewing.customer_email}</p>}
                  {previewing.customer_phone && <p className="text-zinc-600">{previewing.customer_phone}</p>}
                </div>
                <div className="sm:text-right">
                  <p className="font-semibold uppercase tracking-wider text-zinc-500 mb-1">From</p>
                  <p className="font-display text-sm font-bold text-zinc-900">{branding.brand_name || 'UKG.MEDIA'}</p>
                  {branding.email && <p className="text-zinc-600">{branding.email}</p>}
                  {branding.phone && <p className="text-zinc-600">{branding.phone}</p>}
                  {branding.location && <p className="text-zinc-600">{branding.location}</p>}
                </div>
              </div>

              {previewing.description && (
                <p className="text-xs leading-relaxed text-zinc-700 bg-zinc-200/50 rounded-xl p-3.5">{previewing.description}</p>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b-2 border-zinc-200 text-zinc-500 uppercase tracking-wider">
                      <th className="py-2 pr-3">Description</th>
                      <th className="py-2 px-2 text-right">Qty</th>
                      <th className="py-2 px-2 text-right">Rate</th>
                      <th className="py-2 pl-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {previewing.items.map((it) => (
                      <tr key={it.id}>
                        <td className="py-3 pr-3 font-medium text-zinc-900">{it.description}</td>
                        <td className="py-3 px-2 text-right text-zinc-700">{it.quantity}</td>
                        <td className="py-3 px-2 text-right text-zinc-700">{formatCurrency(it.unit_price, branding.currency_symbol)}</td>
                        <td className="py-3 pl-2 text-right font-semibold text-zinc-900">{formatCurrency(it.total, branding.currency_symbol)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="ml-auto max-w-xs space-y-2 text-xs">
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal</span>
                  <span>{formatCurrency(previewing.subtotal, branding.currency_symbol)}</span>
                </div>
                {previewing.discount_amount > 0 && (
                  <div className="flex justify-between text-zinc-600">
                    <span>Discount</span>
                    <span>- {formatCurrency(previewing.discount_amount, branding.currency_symbol)}</span>
                  </div>
                )}
                {previewing.additional_charges > 0 && (
                  <div className="flex justify-between text-zinc-600">
                    <span>Additional Charges</span>
                    <span>{formatCurrency(previewing.additional_charges, branding.currency_symbol)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center rounded-xl bg-[#0c0c0e] px-4 py-2.5 text-sm font-bold text-white">
                  <span className="text-[#d49b3e]">TOTAL</span>
                  <span>{formatCurrency(previewing.total_amount, branding.currency_symbol)}</span>
                </div>
              </div>

              {previewing.terms && (
                <div className="border-t border-zinc-200 pt-4 text-xs text-zinc-600 space-y-1">
                  <p className="font-semibold uppercase tracking-wider text-zinc-500">Terms & Conditions</p>
                  <p className="whitespace-pre-line">{previewing.terms}</p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 border-t border-zinc-200 pt-4">
                <button
                  type="button"
                  onClick={() => setPreviewing(null)}
                  className="rounded-full border border-zinc-300 px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-200 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => handleExportPdf(previewing)}
                  className="rounded-full bg-[#0c0c0e] px-5 py-2 text-xs font-semibold text-[#d49b3e] hover:bg-zinc-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Quotation?"
        description={`Delete quotation ${deleteTarget?.quote_number}?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await api.deleteQuotation(deleteTarget.id);
            showToast('Quotation deleted.', 'success');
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
