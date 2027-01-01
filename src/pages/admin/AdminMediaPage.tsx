import React, { useEffect, useMemo, useState } from 'react';
import {
  Upload,
  Search,
  Trash2,
  Edit3,
  Star,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Crop,
  X,
  Image as ImageIcon,
  Film,
  RefreshCw,
  Plus,
} from 'lucide-react';
import { api, uploadFilesWithProgress } from '../../lib/api';
import { useToast } from '../../contexts/ToastContext';
import { formatBytes, formatDate } from '../../lib/utils';
import { PublishBadge } from '../../components/StatusBadge';
import { ConfirmModal } from '../../components/ConfirmModal';
import { ImageEditorModal } from '../../components/ImageEditorModal';
import type { AspectFormat, Category, MediaItem, MediaType, PublishStatus } from '../../types';

interface StagedUpload {
  id: string;
  file: File;
  previewUrl: string;
  title: string;
  subject_name: string;
  category_id: string;
  description: string;
  shot_date: string;
  location: string;
  aspect_format: AspectFormat;
  is_featured: boolean;
  status: PublishStatus;
  posterFile?: File | null;
  posterPreview?: string | null;
}

const PAGE_SIZE = 12;

export const AdminMediaPage: React.FC<{ mediaType: MediaType }> = ({ mediaType }) => {
  const { showToast } = useToast();
  const isPhoto = mediaType === 'photo';
  const [items, setItems] = useState<MediaItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortBy, setSortBy] = useState<'order' | 'newest' | 'title'>('order');
  const [page, setPage] = useState(1);

  // Staged uploads (preview before saving!)
  const [staged, setStaged] = useState<StagedUpload[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);

  // Edit existing item modal
  const [editing, setEditing] = useState<MediaItem | null>(null);
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [replacePosterFile, setReplacePosterFile] = useState<File | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Image editor modal (works on both staged files and existing photo)
  const [cropTarget, setCropTarget] = useState<{ kind: 'staged' | 'existing'; id: string; src: string; name: string } | null>(null);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<MediaItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Inline "+ New Category" creator (works right inside upload & edit screens)
  const [quickCatTarget, setQuickCatTarget] = useState<string | null>(null);
  const [quickCatName, setQuickCatName] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);

  const handleQuickCreateCategory = async (target: string) => {
    const trimmed = quickCatName.trim();
    if (trimmed.length < 2) {
      showToast('Enter a category name (at least 2 characters).', 'error');
      return;
    }
    setCreatingCat(true);
    try {
      const created = await api.createCategory({ name: trimmed, is_enabled: true });
      setCategories((prev) => [...prev, created]);
      if (target === 'edit') {
        setEditing((prev) => (prev ? { ...prev, category_id: created.id } : prev));
      } else {
        setStaged((prev) => prev.map((x) => (x.id === target ? { ...x, category_id: created.id } : x)));
      }
      setQuickCatTarget(null);
      setQuickCatName('');
      showToast(`Added "${created.name}" category — it is now live on your website!`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Could not create category.', 'error');
    } finally {
      setCreatingCat(false);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [m, c] = await Promise.all([
        api.getAdminMedia({ type: mediaType }),
        api.getAdminCategories(),
      ]);
      setItems(m);
      setCategories(c);
    } catch (err: any) {
      showToast(err.message || 'Failed to load media library.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setStaged([]);
    setPage(1);
    loadData();
  }, [mediaType]);

  const handleSelectFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    const maxBytes = 50 * 1024 * 1024;
    const valid: StagedUpload[] = [];

    for (const file of files) {
      if (isPhoto && !file.type.startsWith('image/')) {
        showToast(`${file.name} is not an image file.`, 'error');
        continue;
      }
      if (!isPhoto && !file.type.startsWith('video/')) {
        showToast(`${file.name} is not a video file.`, 'error');
        continue;
      }
      if (file.size > maxBytes) {
        showToast(`${file.name} exceeds 50 MB limit.`, 'error');
        continue;
      }
      const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
      valid.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        title: cleanTitle || (isPhoto ? 'Untitled Photo' : 'Untitled Video'),
        subject_name: '',
        category_id: categories[0]?.id || '',
        description: '',
        shot_date: new Date().toISOString().slice(0, 10),
        location: '',
        aspect_format: isPhoto ? 'landscape' : 'landscape',
        is_featured: false,
        status: 'published',
      });
    }
    setStaged((prev) => [...prev, ...valid]);
  };

  const handleSaveStaged = async () => {
    if (staged.length === 0) return;
    setUploading(true);
    setUploadProgress(0);
    try {
      const filesToUpload = staged.map((s) => s.file);
      const uploaded = await uploadFilesWithProgress(filesToUpload, (pct) => setUploadProgress(pct));

      let savedCount = 0;
      for (let i = 0; i < staged.length; i++) {
        const s = staged[i];
        const up = uploaded[i];
        if (!up) continue;
        let thumbUrl: string | null = isPhoto ? up.url : null;
        if (!isPhoto && s.posterFile) {
          const [posterUp] = await uploadFilesWithProgress([s.posterFile]);
          thumbUrl = posterUp?.url || null;
        }
        await api.createMedia({
          type: mediaType,
          title: s.title.trim() || 'Untitled',
          subject_name: s.subject_name.trim(),
          category_id: s.category_id || null,
          description: s.description.trim(),
          media_url: up.url,
          thumbnail_url: thumbUrl,
          aspect_format: s.aspect_format,
          shot_date: s.shot_date || null,
          location: s.location.trim(),
          is_featured: s.is_featured,
          status: s.status,
          file_size: up.size,
          mime_type: up.mime_type,
        });
        savedCount++;
      }

      staged.forEach((s) => {
        URL.revokeObjectURL(s.previewUrl);
        if (s.posterPreview) URL.revokeObjectURL(s.posterPreview);
      });
      setStaged([]);
      showToast(`Uploaded and saved ${savedCount} ${isPhoto ? 'photo' : 'video'}(s).`, 'success');
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Upload failed. Nothing was falsely saved.', 'error');
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      let nextMediaUrl = editing.media_url;
      let nextThumbUrl = editing.thumbnail_url;
      let nextSize = editing.file_size;
      let nextMime = editing.mime_type;

      if (replaceFile) {
        const [up] = await uploadFilesWithProgress([replaceFile]);
        nextMediaUrl = up.url;
        nextSize = up.size;
        nextMime = up.mime_type;
        if (isPhoto) nextThumbUrl = up.url;
      }
      if (replacePosterFile) {
        const [pup] = await uploadFilesWithProgress([replacePosterFile]);
        nextThumbUrl = pup.url;
      }

      await api.updateMedia(editing.id, {
        title: editing.title,
        subject_name: editing.subject_name,
        category_id: editing.category_id || null,
        description: editing.description,
        aspect_format: editing.aspect_format,
        shot_date: editing.shot_date,
        location: editing.location,
        is_featured: editing.is_featured,
        status: editing.status,
        media_url: nextMediaUrl,
        thumbnail_url: nextThumbUrl,
        file_size: nextSize,
        mime_type: nextMime,
      });

      showToast('Media updated successfully.', 'success');
      setEditing(null);
      setReplaceFile(null);
      setReplacePosterFile(null);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to update media.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleQuickToggle = async (item: MediaItem, field: 'status' | 'is_featured') => {
    try {
      const payload =
        field === 'status'
          ? { status: item.status === 'published' ? 'draft' : 'published' as PublishStatus }
          : { is_featured: !item.is_featured };
      const updated = await api.updateMedia(item.id, payload);
      setItems((prev) => prev.map((x) => (x.id === item.id ? updated : x)));
      showToast(
        field === 'status'
          ? `Moved to ${updated.status}.`
          : updated.is_featured
          ? 'Marked as featured.'
          : 'Removed from featured.',
        'success'
      );
    } catch (err: any) {
      showToast(err.message || 'Update failed.', 'error');
    }
  };

  const handleMoveOrder = async (itemId: string, dir: -1 | 1) => {
    const idx = items.findIndex((i) => i.id === itemId);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    setItems(copy);
    try {
      await api.reorderMedia(copy.map((i) => i.id));
    } catch (err: any) {
      showToast(err.message || 'Reorder failed.', 'error');
      loadData();
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteMedia(deleteTarget.id);
      setItems((prev) => prev.filter((x) => x.id !== deleteTarget.id));
      showToast('Deleted permanently.', 'success');
      setDeleteTarget(null);
    } catch (err: any) {
      showToast(err.message || 'Delete failed.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const filtered = useMemo(() => {
    let list = items.filter((item) => {
      if (filterStatus !== 'all' && item.status !== filterStatus) return false;
      if (filterCat === 'uncategorized' && item.category_id !== null) return false;
      if (filterCat !== 'all' && filterCat !== 'uncategorized' && item.category_id !== filterCat) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.subject_name.toLowerCase().includes(q) ||
          item.location.toLowerCase().includes(q)
        );
      }
      return true;
    });
    if (sortBy === 'newest') list = [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
    if (sortBy === 'title') list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    return list;
  }, [items, filterStatus, filterCat, search, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[var(--brand-accent)]">Easy Upload</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white flex items-center gap-2.5">
            {isPhoto ? <ImageIcon className="h-7 w-7 text-[var(--brand-accent)]" /> : <Film className="h-7 w-7 text-[var(--brand-accent)]" />}
            {isPhoto ? 'Add & Manage Photos' : 'Add & Manage Videos'}
          </h1>
          <p className="text-sm text-[#9a9891] mt-1">
            Upload straight from your phone or laptop — select one or multiple {isPhoto ? 'photos' : 'videos'} at a time.
          </p>
        </div>

        <label className="btn-primary cursor-pointer self-start sm:self-auto px-6 py-3">
          <Upload className="h-4 w-4" />
          Choose {isPhoto ? 'Photos' : 'Videos'}
          <input
            type="file"
            multiple
            accept={isPhoto ? 'image/*' : 'video/mp4,video/quicktime,video/webm,video/*'}
            className="sr-only"
            onChange={(e) => {
              handleSelectFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      {/* Big Friendly Drag & Drop Upload Box + 3-Step Visual Guide */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          handleSelectFiles(e.dataTransfer.files);
        }}
        className={`rounded-3xl border-2 border-dashed p-6 sm:p-8 text-center transition ${
          dragActive
            ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/10 scale-[1.01]'
            : 'border-white/15 bg-white/[0.02] hover:border-[var(--brand-accent)]/45'
        }`}
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--brand-accent)]/15 text-[var(--brand-accent)] mb-3">
          <Upload className="h-6 w-6" />
        </div>
        <h2 className="font-display text-lg font-semibold text-white">
          {dragActive
            ? `Drop your ${isPhoto ? 'photos' : 'videos'} right here`
            : `Drag & drop ${isPhoto ? 'photos' : 'videos'} here — or tap the button below`}
        </h2>
        <p className="mt-1 text-xs text-[#9a9891]">
          {isPhoto
            ? 'Supports JPG, PNG, WebP, HEIC from iPhone or computer (up to 50 MB each).'
            : 'Supports MP4, MOV, WebM from iPhone or computer (up to 50 MB each). Add a cover photo after picking!'}
        </p>

        <div className="mt-4">
          <label className="btn-primary cursor-pointer px-6 py-2.5 text-sm">
            <Upload className="h-4 w-4" />
            Select from Phone / Computer
            <input
              type="file"
              multiple
              accept={isPhoto ? 'image/*' : 'video/mp4,video/quicktime,video/webm,video/*'}
              className="sr-only"
              onChange={(e) => {
                handleSelectFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-white/[0.08] pt-5 max-w-2xl mx-auto text-left">
          <div className="flex items-start gap-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-accent)]/20 text-[var(--brand-accent)] font-mono-tech text-xs font-bold">1</span>
            <p className="text-xs text-[#c2c0b8]"><strong className="text-white block">Pick files</strong>Select one or many {isPhoto ? 'photos' : 'videos'} together.</p>
          </div>
          <div className="flex items-start gap-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-accent)]/20 text-[var(--brand-accent)] font-mono-tech text-xs font-bold">2</span>
            <p className="text-xs text-[#c2c0b8]"><strong className="text-white block">Choose category</strong>Pick Cars, Bikes, Weddings, etc. (Title auto-fills.)</p>
          </div>
          <div className="flex items-start gap-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-accent)]/20 text-[var(--brand-accent)] font-mono-tech text-xs font-bold">3</span>
            <p className="text-xs text-[#c2c0b8]"><strong className="text-white block">Tap Publish</strong>It goes live on your website immediately.</p>
          </div>
        </div>
      </div>

      {/* Staged Upload Preview Queue */}
      {staged.length > 0 && (
        <div className="glass-panel rounded-2xl border border-[var(--brand-accent)]/35 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Ready to Publish ({staged.length} {isPhoto ? 'photo' : 'video'}{staged.length === 1 ? '' : 's'})
              </h2>
              <p className="text-xs text-[#9a9891]">Titles are auto-filled — just pick a category and tap Publish Now.</p>
            </div>
            <div className="flex items-center gap-2.5">
              <button type="button" onClick={() => setStaged([])} className="btn-secondary text-xs py-2" disabled={uploading}>
                Clear All
              </button>
              <button type="button" onClick={handleSaveStaged} className="btn-primary text-xs py-2.5 px-5" disabled={uploading}>
                <Upload className="h-3.5 w-3.5" />
                {uploading ? `Uploading ${uploadProgress}%...` : `Publish ${staged.length} Now`}
              </button>
            </div>
          </div>

          {uploading && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-[var(--brand-accent)] transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          )}

          <div className="space-y-4">
            {staged.map((s) => (
              <div key={s.id} className="rounded-2xl border border-white/10 bg-black/35 p-4 grid grid-cols-1 lg:grid-cols-[180px_1fr] gap-4">
                <div className="space-y-2">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#101014]">
                    {isPhoto ? (
                      <img src={s.previewUrl} alt={s.title} className="h-full w-full object-cover" />
                    ) : (
                      <video src={s.previewUrl} className="h-full w-full object-cover" controls preload="metadata" />
                    )}
                    <button
                      type="button"
                      onClick={() => setStaged((prev) => prev.filter((x) => x.id !== s.id))}
                      className="absolute top-2 right-2 rounded-full bg-black/75 p-1 text-white/80 hover:text-white"
                      aria-label="Remove staged file"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-[11px] text-[#8d8b84] truncate">{s.file.name} · {formatBytes(s.file.size)}</p>
                  {isPhoto && (
                    <button
                      type="button"
                      onClick={() => setCropTarget({ kind: 'staged', id: s.id, src: s.previewUrl, name: s.file.name })}
                      className="btn-secondary w-full py-1.5 text-xs"
                    >
                      <Crop className="h-3.5 w-3.5" /> Crop / Edit
                    </button>
                  )}
                  {!isPhoto && (
                    <label className="btn-secondary w-full py-1.5 text-xs cursor-pointer">
                      {s.posterFile ? 'Poster Added ✓' : 'Add Poster Cover'}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          const pf = e.target.files?.[0];
                          if (!pf) return;
                          setStaged((prev) =>
                            prev.map((x) =>
                              x.id === s.id ? { ...x, posterFile: pf, posterPreview: URL.createObjectURL(pf) } : x
                            )
                          );
                        }}
                      />
                    </label>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-medium text-[#b5b3ac] mb-1">
                      {isPhoto ? 'Photo Name' : 'Video Name'} *
                    </label>
                    <input
                      placeholder={isPhoto ? 'e.g. BMW M4 Night Shoot' : 'e.g. Goa Cinematic Film'}
                      value={s.title}
                      onChange={(e) => setStaged((prev) => prev.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)))}
                      className="input-field text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#b5b3ac] mb-1">
                      Car / Bike / Event Name
                    </label>
                    <input
                      placeholder="e.g. Royal Enfield Classic, Arjun's Birthday"
                      value={s.subject_name}
                      onChange={(e) => setStaged((prev) => prev.map((x) => (x.id === s.id ? { ...x, subject_name: e.target.value } : x)))}
                      className="input-field text-xs"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-medium text-[#b5b3ac]">Category</label>
                      <button
                        type="button"
                        onClick={() => {
                          setQuickCatTarget(quickCatTarget === s.id ? null : s.id);
                          setQuickCatName('');
                        }}
                        className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--brand-accent)] hover:underline cursor-pointer"
                      >
                        <Plus className="h-3 w-3" /> New Category
                      </button>
                    </div>
                    {quickCatTarget === s.id ? (
                      <div className="flex gap-1.5">
                        <input
                          autoFocus
                          placeholder="e.g. Drone, Pre-Wedding"
                          value={quickCatName}
                          onChange={(e) => setQuickCatName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleQuickCreateCategory(s.id);
                            }
                          }}
                          className="input-field text-xs py-1.5 flex-1"
                        />
                        <button
                          type="button"
                          disabled={creatingCat}
                          onClick={() => handleQuickCreateCategory(s.id)}
                          className="btn-primary text-xs py-1.5 px-3 shrink-0"
                        >
                          {creatingCat ? '...' : 'Add'}
                        </button>
                      </div>
                    ) : (
                      <select
                        value={s.category_id}
                        onChange={(e) => setStaged((prev) => prev.map((x) => (x.id === s.id ? { ...x, category_id: e.target.value } : x)))}
                        className="input-field text-xs"
                      >
                        <option value="">Uncategorised</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#b5b3ac] mb-1">Shoot Date</label>
                    <input
                      type="date"
                      value={s.shot_date}
                      onChange={(e) => setStaged((prev) => prev.map((x) => (x.id === s.id ? { ...x, shot_date: e.target.value } : x)))}
                      className="input-field text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#b5b3ac] mb-1">Location</label>
                    <input
                      placeholder="e.g. Hyderabad, Goa Beach"
                      value={s.location}
                      onChange={(e) => setStaged((prev) => prev.map((x) => (x.id === s.id ? { ...x, location: e.target.value } : x)))}
                      className="input-field text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#b5b3ac] mb-1">Shape / Format</label>
                    <select
                      value={s.aspect_format}
                      onChange={(e) => setStaged((prev) => prev.map((x) => (x.id === s.id ? { ...x, aspect_format: e.target.value as AspectFormat } : x)))}
                      className="input-field text-xs"
                    >
                      <option value="landscape">Wide (Landscape 16:9)</option>
                      <option value="vertical">Tall / Reel (Vertical 9:16)</option>
                      <option value="portrait">Portrait (4:5)</option>
                      <option value="square">Square (1:1)</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-[#b5b3ac] mb-1">Short Caption / Details (optional)</label>
                    <input
                      placeholder="Add a short story or note shown when opened"
                      value={s.description}
                      onChange={(e) => setStaged((prev) => prev.map((x) => (x.id === s.id ? { ...x, description: e.target.value } : x)))}
                      className="input-field text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#b5b3ac] mb-1">Who can see it?</label>
                    <div className="flex items-center gap-3">
                      <select
                        value={s.status}
                        onChange={(e) => setStaged((prev) => prev.map((x) => (x.id === s.id ? { ...x, status: e.target.value as PublishStatus } : x)))}
                        className="input-field text-xs flex-1"
                      >
                        <option value="published">Public (Live)</option>
                        <option value="draft">Draft (Hidden)</option>
                      </select>
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-[#cfcdc5] whitespace-nowrap cursor-pointer">
                        <input
                          type="checkbox"
                          checked={s.is_featured}
                          onChange={(e) => setStaged((prev) => prev.map((x) => (x.id === s.id ? { ...x, is_featured: e.target.checked } : x)))}
                          className="accent-[var(--brand-accent)]"
                        />
                        Homepage
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search / Filter / Sort Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-[#8d8b84] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search title, car/bike/event, location..."
            className="input-field pl-10 text-sm"
          />
        </div>
        <select
          value={filterCat}
          onChange={(e) => {
            setFilterCat(e.target.value);
            setPage(1);
          }}
          className="input-field w-full sm:w-auto text-sm"
        >
          <option value="all">All Categories</option>
          <option value="uncategorized">Uncategorised</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select
          value={filterStatus}
          onChange={(e) => {
            setFilterStatus(e.target.value);
            setPage(1);
          }}
          className="input-field w-full sm:w-auto text-sm"
        >
          <option value="all">All Status</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="input-field w-full sm:w-auto text-sm">
          <option value="order">Custom Order</option>
          <option value="newest">Newest First</option>
          <option value="title">Title A–Z</option>
        </select>
        <button type="button" onClick={loadData} className="btn-secondary p-2.5" aria-label="Refresh media">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Media Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-64 rounded-2xl bg-white/[0.04] animate-pulse" />)}
        </div>
      ) : paged.length === 0 ? (
        <div className="glass-panel rounded-2xl p-14 text-center space-y-2">
          <p className="font-display text-lg font-semibold text-white">No {isPhoto ? 'photos' : 'videos'} found</p>
          <p className="text-sm text-[#8d8b84]">Use the Upload button above to add files directly from your iPhone or computer.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {paged.map((item) => (
            <div key={item.id} className="glass-panel rounded-2xl overflow-hidden flex flex-col">
              <div className="relative aspect-[4/3] bg-[#0b0b0e] overflow-hidden">
                {item.thumbnail_url || isPhoto ? (
                  <img
                    src={item.thumbnail_url || item.media_url}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center">
                    <Film className="h-8 w-8 text-white/25" />
                  </div>
                )}
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <PublishBadge status={item.status} />
                  {item.is_featured && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/90 px-2 py-0.5 text-[10px] font-semibold text-black">
                      <Star className="h-2.5 w-2.5 fill-current" /> Featured
                    </span>
                  )}
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--brand-accent)]">
                    {item.category_name || 'Uncategorised'}
                  </p>
                  <h3 className="font-display text-base font-semibold text-white truncate">{item.title}</h3>
                  <p className="text-xs text-[#8d8b84] truncate">
                    {[item.subject_name, item.location, formatDate(item.shot_date)].filter((x) => x && x !== '—').join(' · ') || 'No extra details'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-white/[0.08] pt-3">
                  <div className="flex items-center gap-1">
                    {sortBy === 'order' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleMoveOrder(item.id, -1)}
                          className="rounded-lg border border-white/10 p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
                          title="Move up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveOrder(item.id, 1)}
                          className="rounded-lg border border-white/10 p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
                          title="Move down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => handleQuickToggle(item, 'is_featured')}
                      className={`rounded-lg border p-1.5 transition ${
                        item.is_featured
                          ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                          : 'border-white/10 text-white/60 hover:bg-white/10'
                      }`}
                      title="Toggle Featured"
                    >
                      <Star className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickToggle(item, 'status')}
                      className="rounded-lg border border-white/10 p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
                      title={item.status === 'published' ? 'Unpublish (move to draft)' : 'Publish'}
                    >
                      {item.status === 'published' ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(item);
                        setReplaceFile(null);
                        setReplacePosterFile(null);
                      }}
                      className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-white hover:bg-white/10 inline-flex items-center gap-1"
                    >
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="rounded-lg border border-red-500/25 p-1.5 text-red-400 hover:bg-red-500/15"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-secondary text-xs py-1.5">
            Previous
          </button>
          <span className="font-mono-tech text-xs text-[#9a9891]">Page {page} of {totalPages}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="btn-secondary text-xs py-1.5">
            Next
          </button>
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4" onClick={() => setEditing(null)}>
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border border-white/12 bg-[#111115] p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">Edit {isPhoto ? 'Photo' : 'Video'}</h2>
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg p-1.5 text-white/50 hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 items-start">
              <div className="w-full sm:w-40 aspect-[4/3] rounded-xl overflow-hidden bg-black shrink-0 border border-white/10">
                <img
                  src={
                    replacePosterFile
                      ? URL.createObjectURL(replacePosterFile)
                      : replaceFile && isPhoto
                      ? URL.createObjectURL(replaceFile)
                      : editing.thumbnail_url || editing.media_url
                  }
                  alt={editing.title}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="btn-secondary text-xs py-2 cursor-pointer">
                  Replace Media File
                  <input
                    type="file"
                    accept={isPhoto ? 'image/*' : 'video/*'}
                    className="sr-only"
                    onChange={(e) => e.target.files?.[0] && setReplaceFile(e.target.files[0])}
                  />
                </label>
                {isPhoto && (
                  <button
                    type="button"
                    onClick={() =>
                      setCropTarget({
                        kind: 'existing',
                        id: editing.id,
                        src: replaceFile ? URL.createObjectURL(replaceFile) : editing.media_url,
                        name: `${editing.title}.jpg`,
                      })
                    }
                    className="btn-secondary text-xs py-2"
                  >
                    <Crop className="h-3.5 w-3.5" /> Crop / Adjust Image
                  </button>
                )}
                {!isPhoto && (
                  <label className="btn-secondary text-xs py-2 cursor-pointer">
                    {replacePosterFile ? 'New Poster Selected ✓' : 'Replace Poster Cover'}
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => e.target.files?.[0] && setReplacePosterFile(e.target.files[0])}
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#9a9891] mb-1">{isPhoto ? 'Photo Name' : 'Video Name'} *</label>
                <input required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="input-field" />
              </div>
              <div>
                <label className="block text-xs text-[#9a9891] mb-1">Car / Bike / Event Name</label>
                <input value={editing.subject_name} onChange={(e) => setEditing({ ...editing, subject_name: e.target.value })} className="input-field" />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-[#9a9891]">Category</label>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickCatTarget(quickCatTarget === 'edit' ? null : 'edit');
                      setQuickCatName('');
                    }}
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--brand-accent)] hover:underline cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> New Category
                  </button>
                </div>
                {quickCatTarget === 'edit' ? (
                  <div className="flex gap-1.5">
                    <input
                      autoFocus
                      placeholder="e.g. Drone, Pre-Wedding"
                      value={quickCatName}
                      onChange={(e) => setQuickCatName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleQuickCreateCategory('edit');
                        }
                      }}
                      className="input-field text-sm flex-1"
                    />
                    <button
                      type="button"
                      disabled={creatingCat}
                      onClick={() => handleQuickCreateCategory('edit')}
                      className="btn-primary text-xs px-3.5 shrink-0"
                    >
                      {creatingCat ? '...' : 'Add'}
                    </button>
                  </div>
                ) : (
                  <select
                    value={editing.category_id || ''}
                    onChange={(e) => setEditing({ ...editing, category_id: e.target.value || null })}
                    className="input-field"
                  >
                    <option value="">Uncategorised</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                )}
              </div>
              <div>
                <label className="block text-xs text-[#9a9891] mb-1">Shape / Format</label>
                <select
                  value={editing.aspect_format}
                  onChange={(e) => setEditing({ ...editing, aspect_format: e.target.value as AspectFormat })}
                  className="input-field"
                >
                  <option value="landscape">Wide (Landscape 16:9)</option>
                  <option value="vertical">Tall / Reel (Vertical 9:16)</option>
                  <option value="portrait">Portrait (4:5)</option>
                  <option value="square">Square (1:1)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9a9891] mb-1">Shoot Date</label>
                <input type="date" value={editing.shot_date || ''} onChange={(e) => setEditing({ ...editing, shot_date: e.target.value || null })} className="input-field" />
              </div>
              <div>
                <label className="block text-xs text-[#9a9891] mb-1">Location</label>
                <input value={editing.location} onChange={(e) => setEditing({ ...editing, location: e.target.value })} className="input-field" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#9a9891] mb-1">Description</label>
                <textarea rows={3} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="input-field" />
              </div>
              <div>
                <label className="block text-xs text-[#9a9891] mb-1">Status</label>
                <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as PublishStatus })} className="input-field">
                  <option value="published">Published (Visible Publicly)</option>
                  <option value="draft">Draft (Hidden)</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-sm text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editing.is_featured}
                    onChange={(e) => setEditing({ ...editing, is_featured: e.target.checked })}
                    className="accent-[var(--brand-accent)]"
                  />
                  Featured on Homepage
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
              <button type="button" onClick={() => setEditing(null)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={savingEdit} className="btn-primary">
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Image Editor Modal */}
      <ImageEditorModal
        open={Boolean(cropTarget)}
        imageSrc={cropTarget?.src || ''}
        fileName={cropTarget?.name || 'image.jpg'}
        onClose={() => setCropTarget(null)}
        onSave={(editedFile) => {
          if (!cropTarget) return;
          if (cropTarget.kind === 'staged') {
            setStaged((prev) =>
              prev.map((x) =>
                x.id === cropTarget.id ? { ...x, file: editedFile, previewUrl: URL.createObjectURL(editedFile) } : x
              )
            );
          } else {
            setReplaceFile(editedFile);
          }
          setCropTarget(null);
          showToast('Image edits applied. Save to persist.', 'info');
        }}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete ${isPhoto ? 'Photo' : 'Video'}?`}
        description={`"${deleteTarget?.title}" will be permanently removed from the database and storage.`}
        confirmLabel="Delete Permanently"
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
