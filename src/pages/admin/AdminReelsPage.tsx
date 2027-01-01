import React, { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, ArrowUp, ArrowDown, ExternalLink, X, Upload, Clapperboard, Info } from 'lucide-react';
import { api, uploadFilesWithProgress } from '../../lib/api';
import { useToast } from '../../contexts/ToastContext';
import { formatCompactNumber } from '../../lib/utils';
import { MetricSourceBadge, PublishBadge } from '../../components/StatusBadge';
import { ConfirmModal } from '../../components/ConfirmModal';
import type { Category, PublishStatus, ReelItem } from '../../types';

const EMPTY_FORM = {
  title: '',
  description: '',
  instagram_url: '',
  thumbnail_url: '' as string | null,
  category_id: '',
  is_featured: false,
  status: 'published' as PublishStatus,
  views: '',
  likes: '',
  comments: '',
  reach: '',
  engagement_rate: '',
  posted_at: '',
};

export const AdminReelsPage: React.FC = () => {
  const { showToast } = useToast();
  const [reels, setReels] = useState<ReelItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ReelItem | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [r, c] = await Promise.all([api.getAdminReels(), api.getAdminCategories()]);
      setReels(r);
      setCategories(c);
    } catch (err: any) {
      showToast(err.message || 'Failed to load Reels.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (reel: ReelItem) => {
    setEditingId(reel.id);
    setForm({
      title: reel.title,
      description: reel.description,
      instagram_url: reel.instagram_url,
      thumbnail_url: reel.thumbnail_url || '',
      category_id: reel.category_id || '',
      is_featured: reel.is_featured,
      status: reel.status,
      views: reel.views !== null ? String(reel.views) : '',
      likes: reel.likes !== null ? String(reel.likes) : '',
      comments: reel.comments !== null ? String(reel.comments) : '',
      reach: reel.reach !== null ? String(reel.reach) : '',
      engagement_rate: reel.engagement_rate !== null ? String(reel.engagement_rate) : '',
      posted_at: reel.posted_at || '',
    });
    setModalOpen(true);
  };

  const handleThumbUpload = async (file: File) => {
    setUploadingThumb(true);
    try {
      const [up] = await uploadFilesWithProgress([file]);
      setForm((f) => ({ ...f, thumbnail_url: up.url }));
      showToast('Thumbnail uploaded.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Thumbnail upload failed.', 'error');
    } finally {
      setUploadingThumb(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        category_id: form.category_id || null,
        thumbnail_url: form.thumbnail_url || null,
        views: form.views === '' ? null : Number(form.views),
        likes: form.likes === '' ? null : Number(form.likes),
        comments: form.comments === '' ? null : Number(form.comments),
        reach: form.reach === '' ? null : Number(form.reach),
        engagement_rate: form.engagement_rate === '' ? null : Number(form.engagement_rate),
        posted_at: form.posted_at || null,
      };
      if (editingId) {
        await api.updateReel(editingId, payload);
        showToast('Reel updated.', 'success');
      } else {
        await api.createReel(payload);
        showToast('Reel added.', 'success');
      }
      setModalOpen(false);
      await load();
    } catch (err: any) {
      showToast(err.message || 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const move = async (id: string, dir: -1 | 1) => {
    const idx = reels.findIndex((r) => r.id === id);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= reels.length) return;
    const copy = [...reels];
    const [m] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, m);
    setReels(copy);
    await api.reorderReels(copy.map((r) => r.id)).catch((err) => {
      showToast(err.message, 'error');
      load();
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[var(--brand-accent)]">Short-Form</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white flex items-center gap-2.5">
            <Clapperboard className="h-7 w-7 text-[var(--brand-accent)]" /> Instagram Reels
          </h1>
          <p className="text-xs text-[#8d8b84] mt-1">Manage Reel links, thumbnails, order, and clearly labelled performance figures.</p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary self-start sm:self-auto">
          <Plus className="h-4 w-4" /> Add Reel
        </button>
      </div>

      <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-xs text-amber-100/90 flex items-start gap-2.5">
        <Info className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
        <span>
          <strong>Meta Instagram Graph API: Not Connected.</strong> Phase 1 supports optional manual metric entry — any figures you enter are visibly tagged <strong>Manually Entered</strong> and never presented as live API data.
        </span>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-48 rounded-2xl bg-white/[0.04] animate-pulse" />)}
        </div>
      ) : reels.length === 0 ? (
        <div className="glass-panel rounded-2xl p-14 text-center space-y-2">
          <p className="font-display text-lg font-semibold text-white">No Reels added yet</p>
          <p className="text-sm text-[#8d8b84]">Add your Instagram Reel links to display them on the homepage and Reels page.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {reels.map((r) => (
            <div key={r.id} className="glass-panel rounded-2xl overflow-hidden flex flex-col">
              <div className="relative h-44 bg-[#0b0b0e]">
                {r.thumbnail_url ? (
                  <img src={r.thumbnail_url} alt={r.title} className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-white/25"><Clapperboard className="h-8 w-8" /></div>
                )}
                <div className="absolute top-2.5 left-2.5 flex gap-1.5">
                  <PublishBadge status={r.status} />
                  <MetricSourceBadge source={r.metric_source} />
                </div>
              </div>
              <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-display text-base font-semibold text-white truncate">{r.title}</h3>
                  <a href={r.instagram_url} target="_blank" rel="noreferrer" className="text-xs text-[var(--brand-accent)] hover:underline inline-flex items-center gap-1 truncate max-w-full">
                    Instagram link <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                  <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-[#a5a39b]">
                    <span>Views: <strong className="text-white">{formatCompactNumber(r.views)}</strong></span>
                    <span>Likes: <strong className="text-white">{formatCompactNumber(r.likes)}</strong></span>
                    <span>Comments: <strong className="text-white">{formatCompactNumber(r.comments)}</strong></span>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-white/[0.08] pt-3">
                  <div className="flex gap-1">
                    <button type="button" onClick={() => move(r.id, -1)} className="rounded-lg border border-white/10 p-1.5 text-white/60 hover:bg-white/10"><ArrowUp className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => move(r.id, 1)} className="rounded-lg border border-white/10 p-1.5 text-white/60 hover:bg-white/10"><ArrowDown className="h-3.5 w-3.5" /></button>
                  </div>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => openEdit(r)} className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-white hover:bg-white/10 inline-flex items-center gap-1">
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                    <button type="button" onClick={() => setDeleteTarget(r)} className="rounded-lg border border-red-500/25 p-1.5 text-red-400 hover:bg-red-500/15">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={() => setModalOpen(false)}>
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border border-white/12 bg-[#111115] p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">{editingId ? 'Edit Reel' : 'Add Instagram Reel'}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg p-1.5 text-white/50 hover:bg-white/10"><X className="h-4 w-4" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#9a9891] mb-1">Reel Title *</label>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-field" placeholder="e.g. Royal Enfield Coastal Sunset Reel" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#9a9891] mb-1">Instagram Reel URL *</label>
                <input required type="url" value={form.instagram_url} onChange={(e) => setForm({ ...form, instagram_url: e.target.value })} className="input-field" placeholder="https://www.instagram.com/reel/..." />
              </div>
              <div>
                <label className="block text-xs text-[#9a9891] mb-1">Category</label>
                <select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className="input-field">
                  <option value="">Uncategorised</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9a9891] mb-1">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as PublishStatus })} className="input-field">
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
              <div className="sm:col-span-2 flex items-center gap-3">
                <label className="btn-secondary text-xs py-2 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" /> {uploadingThumb ? 'Uploading...' : 'Upload Cover Thumbnail'}
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && handleThumbUpload(e.target.files[0])} />
                </label>
                {form.thumbnail_url && <img src={form.thumbnail_url} alt="thumb" className="h-10 w-10 rounded-lg object-cover border border-white/15" />}
                <label className="inline-flex items-center gap-2 text-xs text-white ml-auto cursor-pointer">
                  <input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} className="accent-[var(--brand-accent)]" />
                  Featured
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#9a9891] mb-1">Description</label>
                <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-field" />
              </div>

              <div className="sm:col-span-2 border-t border-white/10 pt-4">
                <p className="text-xs font-medium text-amber-300 mb-3">Optional Manual Metrics (labelled as Manually Entered)</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#8d8b84] mb-1">Views / Plays</label>
                    <input type="number" min={0} value={form.views} onChange={(e) => setForm({ ...form, views: e.target.value })} className="input-field text-xs" placeholder="Leave blank" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8d8b84] mb-1">Likes</label>
                    <input type="number" min={0} value={form.likes} onChange={(e) => setForm({ ...form, likes: e.target.value })} className="input-field text-xs" placeholder="Leave blank" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8d8b84] mb-1">Comments</label>
                    <input type="number" min={0} value={form.comments} onChange={(e) => setForm({ ...form, comments: e.target.value })} className="input-field text-xs" placeholder="Leave blank" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8d8b84] mb-1">Reach</label>
                    <input type="number" min={0} value={form.reach} onChange={(e) => setForm({ ...form, reach: e.target.value })} className="input-field text-xs" placeholder="Leave blank" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8d8b84] mb-1">Engagement %</label>
                    <input type="number" step="0.01" min={0} value={form.engagement_rate} onChange={(e) => setForm({ ...form, engagement_rate: e.target.value })} className="input-field text-xs" placeholder="Leave blank" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8d8b84] mb-1">Posted Date</label>
                    <input type="date" value={form.posted_at} onChange={(e) => setForm({ ...form, posted_at: e.target.value })} className="input-field text-xs" />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Reel'}</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Reel?"
        description={`Remove "${deleteTarget?.title}" from your portfolio?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await api.deleteReel(deleteTarget.id);
            showToast('Reel deleted.', 'success');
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
