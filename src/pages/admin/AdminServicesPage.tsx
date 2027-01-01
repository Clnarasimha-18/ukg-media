import React, { useEffect, useState } from 'react';
import { Briefcase, Plus, Edit3, Trash2, ArrowUp, ArrowDown, Upload, X } from 'lucide-react';
import { api, uploadFilesWithProgress } from '../../lib/api';
import { useBranding } from '../../contexts/BrandingContext';
import { useToast } from '../../contexts/ToastContext';
import { formatCurrency } from '../../lib/utils';
import { PublishBadge } from '../../components/StatusBadge';
import { ConfirmModal } from '../../components/ConfirmModal';
import type { PublishStatus, ServiceItem, ServicePackage } from '../../types';

function makeDefaultPackages(): ServicePackage[] {
  return (['Basic', 'Standard', 'Premium'] as const).map((tier) => ({
    id: `${tier.toLowerCase()}-${Date.now()}`,
    tier,
    name: tier,
    price: null,
    show_price: false,
    features: ['Deliverables tailored to shoot'],
    delivery_time: '3–5 days',
  }));
}

export const AdminServicesPage: React.FC = () => {
  const { branding } = useBranding();
  const { showToast } = useToast();
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<ServiceItem> | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ServiceItem | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setServices(await api.getAdminServices());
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
      name: '',
      description: '',
      cover_image_url: null,
      base_price: null,
      discount_percent: 0,
      show_price: false,
      is_available: true,
      status: 'published',
      packages: makeDefaultPackages(),
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.name?.trim()) return;
    setSaving(true);
    try {
      if (editing.id) {
        await api.updateService(editing.id, editing);
        showToast('Service updated. Existing bookings keep their original quoted prices.', 'success');
      } else {
        await api.createService(editing);
        showToast('Service created.', 'success');
      }
      setEditing(null);
      await load();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const move = async (id: string, dir: -1 | 1) => {
    const idx = services.findIndex((s) => s.id === id);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= services.length) return;
    const copy = [...services];
    const [m] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, m);
    setServices(copy);
    await api.reorderServices(copy.map((s) => s.id)).catch((err) => {
      showToast(err.message, 'error');
      load();
    });
  };

  const updatePkg = (idx: number, patch: Partial<ServicePackage>) => {
    if (!editing) return;
    const next = [...(editing.packages || [])];
    next[idx] = { ...next[idx], ...patch };
    setEditing({ ...editing, packages: next });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[var(--brand-accent)]">Offerings & Pricing</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white flex items-center gap-2.5">
            <Briefcase className="h-7 w-7 text-[var(--brand-accent)]" /> Services & Pricing
          </h1>
          <p className="text-xs text-[#8d8b84] mt-1">
            Configure Basic / Standard / Premium packages, discounts, or Contact for Pricing. Price changes never alter past bookings.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary self-start sm:self-auto">
          <Plus className="h-4 w-4" /> Add Service
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-2xl bg-white/[0.04] animate-pulse" />)}</div>
      ) : (
        <div className="space-y-3">
          {services.map((svc) => (
            <div key={svc.id} className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-display text-lg font-semibold text-white">{svc.name}</h3>
                  <PublishBadge status={svc.status} />
                  {!svc.is_available && <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] text-amber-300">Paused</span>}
                </div>
                <p className="text-xs text-[#9a9891] truncate max-w-2xl">{svc.description}</p>
                <p className="font-mono-tech text-xs text-[var(--brand-accent)]">
                  {svc.show_price && svc.base_price !== null
                    ? `${formatCurrency(svc.base_price, branding.currency_symbol)}${svc.discount_percent > 0 ? ` (${svc.discount_percent}% off)` : ''}`
                    : 'Contact for Pricing'}
                  {' · '}
                  {svc.packages.length} package(s)
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button type="button" onClick={() => move(svc.id, -1)} className="rounded-lg border border-white/10 p-1.5 text-white/60 hover:bg-white/10"><ArrowUp className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => move(svc.id, 1)} className="rounded-lg border border-white/10 p-1.5 text-white/60 hover:bg-white/10"><ArrowDown className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => setEditing(JSON.parse(JSON.stringify(svc)))} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-white hover:bg-white/10 inline-flex items-center gap-1">
                  <Edit3 className="h-3 w-3" /> Edit
                </button>
                <button type="button" onClick={() => setDeleteTarget(svc)} className="rounded-lg border border-red-500/25 p-1.5 text-red-400 hover:bg-red-500/15">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={() => setEditing(null)}>
          <form onSubmit={handleSave} onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border border-white/12 bg-[#111115] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">{editing.id ? 'Edit Service' : 'New Service'}</h2>
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg p-1.5 text-white/50 hover:bg-white/10"><X className="h-4 w-4" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#9a9891] mb-1">Service Name *</label>
                <input required value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="input-field" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#9a9891] mb-1">Description</label>
                <textarea rows={2} value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="input-field" />
              </div>
              <div>
                <label className="block text-xs text-[#9a9891] mb-1">Base Price ({branding.currency_symbol})</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editing.base_price ?? ''}
                  onChange={(e) => setEditing({ ...editing, base_price: e.target.value === '' ? null : Number(e.target.value) })}
                  placeholder="Blank = Contact for Pricing"
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9a9891] mb-1">Discount (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={editing.discount_percent ?? 0}
                  onChange={(e) => setEditing({ ...editing, discount_percent: Number(e.target.value || 0) })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9a9891] mb-1">Status</label>
                <select value={editing.status || 'published'} onChange={(e) => setEditing({ ...editing, status: e.target.value as PublishStatus })} className="input-field">
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-4">
                <label className="inline-flex items-center gap-2 text-xs text-white cursor-pointer">
                  <input type="checkbox" checked={Boolean(editing.show_price)} onChange={(e) => setEditing({ ...editing, show_price: e.target.checked })} className="accent-[var(--brand-accent)]" />
                  Display price publicly
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-white cursor-pointer">
                  <input type="checkbox" checked={Boolean(editing.is_available)} onChange={(e) => setEditing({ ...editing, is_available: e.target.checked })} className="accent-[var(--brand-accent)]" />
                  Available
                </label>
              </div>
              <div className="sm:col-span-2 flex items-center gap-3">
                <label className="btn-secondary text-xs py-2 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" /> Upload Cover Image
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const [up] = await uploadFilesWithProgress([f]);
                        setEditing((prev) => ({ ...prev, cover_image_url: up.url }));
                      } catch (err: any) {
                        showToast(err.message, 'error');
                      }
                    }}
                  />
                </label>
                {editing.cover_image_url && <img src={editing.cover_image_url} alt="cover" className="h-10 w-16 rounded-lg object-cover border border-white/10" />}
              </div>
            </div>

            {/* Packages Editor */}
            <div className="space-y-3 border-t border-white/10 pt-4">
              <h3 className="font-display text-sm font-semibold text-white">Packages (Basic / Standard / Premium)</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {(editing.packages || []).map((pkg, idx) => (
                  <div key={pkg.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5 space-y-2.5">
                    <input value={pkg.name} onChange={(e) => updatePkg(idx, { name: e.target.value })} className="input-field text-xs py-1.5" placeholder="Tier name" />
                    <input
                      type="number"
                      min={0}
                      value={pkg.price ?? ''}
                      onChange={(e) => updatePkg(idx, { price: e.target.value === '' ? null : Number(e.target.value) })}
                      className="input-field text-xs py-1.5"
                      placeholder={`Price (${branding.currency_symbol})`}
                    />
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#cfcdc5] cursor-pointer">
                      <input type="checkbox" checked={pkg.show_price} onChange={(e) => updatePkg(idx, { show_price: e.target.checked })} className="accent-[var(--brand-accent)]" />
                      Show price (else Contact)
                    </label>
                    <input
                      value={pkg.delivery_time}
                      onChange={(e) => updatePkg(idx, { delivery_time: e.target.value })}
                      className="input-field text-xs py-1.5"
                      placeholder="Est. delivery"
                    />
                    <textarea
                      rows={3}
                      value={pkg.features.join('\n')}
                      onChange={(e) => updatePkg(idx, { features: e.target.value.split('\n').filter(Boolean) })}
                      className="input-field text-[11px] py-1.5"
                      placeholder="One feature per line"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
              <button type="button" onClick={() => setEditing(null)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Service'}</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Service?"
        description={`Remove "${deleteTarget?.name}"? Existing bookings referencing it will retain their snapshot service name and agreed price.`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await api.deleteService(deleteTarget.id);
            showToast('Service deleted.', 'success');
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
