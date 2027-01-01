import React, { useEffect, useState } from 'react';
import { FolderKanban, Plus, Edit3, Trash2, ArrowUp, ArrowDown, Upload, X, AlertTriangle } from 'lucide-react';
import { api, uploadFilesWithProgress } from '../../lib/api';
import { useToast } from '../../contexts/ToastContext';
import type { Category } from '../../types';

export const AdminCategoriesPage: React.FC = () => {
  const { showToast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState({ name: '', description: '', cover_image_url: '' as string | null, is_enabled: true });
  const [saving, setSaving] = useState(false);

  // Safe Delete Reassignment Dialog
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [resolution, setResolution] = useState<'move' | 'uncategorize'>('uncategorize');
  const [targetCatId, setTargetCatId] = useState('');
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setCategories(await api.getAdminCategories());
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
    setEditing(null);
    setForm({ name: '', description: '', cover_image_url: null, is_enabled: true });
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setForm({ name: cat.name, description: cat.description, cover_image_url: cat.cover_image_url, is_enabled: cat.is_enabled });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.updateCategory(editing.id, form);
        showToast('Category updated.', 'success');
      } else {
        await api.createCategory(form);
        showToast('Category created. It is now live on public filters.', 'success');
      }
      setModalOpen(false);
      await load();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (id: string, dir: -1 | 1) => {
    const idx = categories.findIndex((c) => c.id === id);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= categories.length) return;
    const copy = [...categories];
    const [m] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, m);
    setCategories(copy);
    await api.reorderCategories(copy.map((c) => c.id)).catch((err) => {
      showToast(err.message, 'error');
      load();
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const hasMedia = (deleteTarget.media_count || 0) > 0;
      await api.deleteCategory(
        deleteTarget.id,
        hasMedia ? { resolution, target_category_id: resolution === 'move' ? targetCatId : undefined } : undefined
      );
      showToast('Category deleted safely.', 'success');
      setDeleteTarget(null);
      await load();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const otherCats = categories.filter((c) => c.id !== deleteTarget?.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[var(--brand-accent)]">Taxonomy</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white flex items-center gap-2.5">
            <FolderKanban className="h-7 w-7 text-[var(--brand-accent)]" /> Categories
          </h1>
          <p className="text-xs text-[#8d8b84] mt-1">
            Add new categories (e.g. Drone Photography), rename, reorder, disable, or safely delete with media reassignment.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary self-start sm:self-auto">
          <Plus className="h-4 w-4" /> Add Category
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">{[1, 2, 3, 4].map((i) => <div key={i} className="h-16 rounded-2xl bg-white/[0.04] animate-pulse" />)}</div>
      ) : (
        <div className="glass-panel rounded-2xl overflow-hidden divide-y divide-white/[0.07]">
          {categories.map((cat) => (
            <div key={cat.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:px-5 hover:bg-white/[0.02]">
              <div className="flex items-center gap-4 min-w-0">
                {cat.cover_image_url ? (
                  <img src={cat.cover_image_url} alt={cat.name} className="h-12 w-16 rounded-lg object-cover shrink-0 border border-white/10" />
                ) : (
                  <div className="h-12 w-16 rounded-lg bg-white/[0.05] flex items-center justify-center shrink-0">
                    <FolderKanban className="h-4 w-4 text-white/25" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display text-base font-semibold text-white">{cat.name}</h3>
                    <span className="font-mono-tech text-[11px] text-[#8d8b84]">{cat.media_count || 0} item(s)</span>
                    {!cat.is_enabled && (
                      <span className="rounded-full bg-zinc-500/20 border border-zinc-500/30 px-2 py-0.5 text-[10px] text-zinc-300">Disabled</span>
                    )}
                  </div>
                  <p className="text-xs text-[#8d8b84] truncate">{cat.description || 'No description'}</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button type="button" onClick={() => handleMove(cat.id, -1)} className="rounded-lg border border-white/10 p-1.5 text-white/60 hover:bg-white/10" title="Move up"><ArrowUp className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => handleMove(cat.id, 1)} className="rounded-lg border border-white/10 p-1.5 text-white/60 hover:bg-white/10" title="Move down"><ArrowDown className="h-3.5 w-3.5" /></button>
                <button
                  type="button"
                  onClick={async () => {
                    await api.updateCategory(cat.id, { is_enabled: !cat.is_enabled });
                    showToast(cat.is_enabled ? 'Category hidden from public filters.' : 'Category enabled publicly.', 'success');
                    load();
                  }}
                  className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-white/80 hover:bg-white/10"
                >
                  {cat.is_enabled ? 'Disable' : 'Enable'}
                </button>
                <button type="button" onClick={() => openEdit(cat)} className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-white hover:bg-white/10 inline-flex items-center gap-1">
                  <Edit3 className="h-3 w-3" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteTarget(cat);
                    setResolution('uncategorize');
                    setTargetCatId(categories.find((x) => x.id !== cat.id)?.id || '');
                  }}
                  className="rounded-lg border border-red-500/25 p-1.5 text-red-400 hover:bg-red-500/15"
                  title="Delete category"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={() => setModalOpen(false)}>
          <form onSubmit={handleSave} onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-white/12 bg-[#111115] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">{editing ? 'Edit Category' : 'Add Category'}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-white/50 hover:bg-white/10"><X className="h-4 w-4" /></button>
            </div>
            <div>
              <label className="block text-xs text-[#9a9891] mb-1">Category Name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Drone Photography" className="input-field" />
            </div>
            <div>
              <label className="block text-xs text-[#9a9891] mb-1">Description</label>
              <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-field" />
            </div>
            <div className="flex items-center gap-3">
              <label className="btn-secondary text-xs py-2 cursor-pointer">
                <Upload className="h-3.5 w-3.5" /> Upload Cover
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      const [up] = await uploadFilesWithProgress([f]);
                      setForm((prev) => ({ ...prev, cover_image_url: up.url }));
                    } catch (err: any) {
                      showToast(err.message, 'error');
                    }
                  }}
                />
              </label>
              {form.cover_image_url && <img src={form.cover_image_url} alt="cover" className="h-9 w-14 rounded object-cover border border-white/10" />}
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-white cursor-pointer">
              <input type="checkbox" checked={form.is_enabled} onChange={(e) => setForm({ ...form, is_enabled: e.target.checked })} className="accent-[var(--brand-accent)]" />
              Enabled on public website filters
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Safe Delete with Mandatory Reassignment */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={() => setDeleteTarget(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-white/12 bg-[#121216] p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-white">Delete “{deleteTarget.name}”?</h3>
            </div>

            {(deleteTarget.media_count || 0) > 0 ? (
              <div className="space-y-3 text-sm text-[#b8b6ae]">
                <p>
                  This category contains <strong className="text-white">{deleteTarget.media_count} media item(s)</strong>. Deleting it will <strong>never</strong> silently delete your media. Choose what should happen:
                </p>
                <label className="flex items-center gap-2 rounded-xl border border-white/10 p-3 cursor-pointer">
                  <input type="radio" name="res" checked={resolution === 'uncategorize'} onChange={() => setResolution('uncategorize')} className="accent-[var(--brand-accent)]" />
                  <span>Leave media items uncategorised</span>
                </label>
                {otherCats.length > 0 && (
                  <label className="flex flex-col gap-2 rounded-xl border border-white/10 p-3 cursor-pointer">
                    <div className="flex items-center gap-2">
                      <input type="radio" name="res" checked={resolution === 'move'} onChange={() => setResolution('move')} className="accent-[var(--brand-accent)]" />
                      <span>Move media items to another category</span>
                    </div>
                    {resolution === 'move' && (
                      <select value={targetCatId} onChange={(e) => setTargetCatId(e.target.value)} className="input-field text-xs">
                        {otherCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    )}
                  </label>
                )}
              </div>
            ) : (
              <p className="text-sm text-[#9a9891]">This category has no attached media and can be deleted cleanly.</p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="btn-secondary">Cancel</button>
              <button type="button" onClick={handleConfirmDelete} disabled={deleting} className="btn-danger">
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
