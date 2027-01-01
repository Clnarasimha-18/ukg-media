import React, { useEffect, useState } from 'react';
import { Palette, Upload, Trash2, Eye, Save, CheckCircle2, Plus } from 'lucide-react';
import { api, uploadFilesWithProgress } from '../../lib/api';
import { useBranding } from '../../contexts/BrandingContext';
import { useToast } from '../../contexts/ToastContext';
import type { SiteBranding, Testimonial } from '../../types';

export const AdminBrandingPage: React.FC = () => {
  const { refreshBranding, applyPreviewBranding } = useBranding();
  const { showToast } = useToast();
  const [form, setForm] = useState<SiteBranding | null>(null);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [newTestimonial, setNewTestimonial] = useState({ client_name: '', client_role: '', quote: '', rating: 5 });
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);

  const load = async () => {
    try {
      const [b, t] = await Promise.all([api.getAdminBranding(), api.getAdminTestimonials()]);
      setForm(b.draft ? { ...b, ...b.draft } : b);
      setTestimonials(t);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    load();
    return () => applyPreviewBranding(null);
  }, []);

  const uploadBrandAsset = async (
    field: 'logo_url' | 'favicon_url' | 'hero_image_url' | 'about_photo_url',
    file: File
  ) => {
    try {
      const [up] = await uploadFilesWithProgress([file]);
      setForm((prev) => (prev ? { ...prev, [field]: up.url } : prev));
      showToast('Image uploaded. Click Save & Publish to apply site-wide.', 'info');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleSave = async (action: 'draft' | 'publish') => {
    if (!form) return;
    setSaving(true);
    try {
      const updated = await api.saveBranding(action, form);
      setForm(updated);
      if (action === 'publish') {
        applyPreviewBranding(null);
        await refreshBranding();
        showToast('Website branding published! Navbar, footer, title, and PDFs are updated.', 'success');
      } else {
        showToast('Draft saved. Click Preview or Save & Publish to go live.', 'success');
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const togglePreview = () => {
    if (!form) return;
    if (previewing) {
      applyPreviewBranding(null);
      setPreviewing(false);
    } else {
      applyPreviewBranding(form);
      setPreviewing(true);
      showToast('Live theme preview enabled (unsaved until you Save & Publish).', 'info');
    }
  };

  if (!form) {
    return <div className="h-64 rounded-2xl bg-white/[0.04] animate-pulse" />;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[var(--brand-accent)]">Customisation</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white flex items-center gap-2.5">
            <Palette className="h-7 w-7 text-[var(--brand-accent)]" /> Website Branding
          </h1>
          <p className="text-xs text-[#8d8b84] mt-1">
            Change business name, logo, favicon, colors, hero content, About profile, and social links with zero coding.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={togglePreview} className="btn-secondary text-xs py-2">
            <Eye className="h-3.5 w-3.5" /> {previewing ? 'Exit Preview' : 'Preview'}
          </button>
          <button type="button" disabled={saving} onClick={() => handleSave('draft')} className="btn-secondary text-xs py-2">
            <Save className="h-3.5 w-3.5" /> Save Draft
          </button>
          <button type="button" disabled={saving} onClick={() => handleSave('publish')} className="btn-primary text-xs py-2">
            <CheckCircle2 className="h-3.5 w-3.5" /> {saving ? 'Publishing...' : 'Save & Publish'}
          </button>
        </div>
      </div>

      {/* Brand Identity & Logo */}
      <section className="glass-panel rounded-2xl p-6 space-y-5">
        <h2 className="font-display text-lg font-semibold text-white">Identity & Logo</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">Business / Brand Name</label>
            <input value={form.brand_name} onChange={(e) => setForm({ ...form, brand_name: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">Creator Name</label>
            <input value={form.creator_name} onChange={(e) => setForm({ ...form, creator_name: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">Tagline</label>
            <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">Currency Symbol</label>
            <input value={form.currency_symbol} onChange={(e) => setForm({ ...form, currency_symbol: e.target.value })} className="input-field" maxLength={4} />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-[#9a9891] mb-1">Website Description (SEO & Footer)</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-field" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-white/10 pt-5">
          <div className="space-y-3">
            <label className="block text-xs font-medium text-white">Logo (Transparent PNG or SVG)</label>
            <div className="flex items-center gap-4">
              <div className="h-16 w-40 rounded-xl border border-white/10 bg-[#0b0b0e] flex items-center justify-center px-3">
                {form.logo_url ? (
                  <img
                    src={form.logo_url}
                    alt="Logo preview"
                    style={{ height: `${Math.min(48, form.logo_height_px)}px`, objectFit: form.logo_fit }}
                    className="max-w-full"
                  />
                ) : (
                  <span className="text-xs text-[#706e67]">Text wordmark active</span>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <label className="btn-secondary text-xs py-1.5 px-3 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" /> {form.logo_url ? 'Replace Logo' : 'Upload Logo'}
                  <input type="file" accept="image/png,image/svg+xml,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && uploadBrandAsset('logo_url', e.target.files[0])} />
                </label>
                {form.logo_url && (
                  <button type="button" onClick={() => setForm({ ...form, logo_url: null })} className="text-xs text-red-400 hover:underline text-left inline-flex items-center gap-1">
                    <Trash2 className="h-3 w-3" /> Remove Logo
                  </button>
                )}
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <label className="block text-[11px] text-[#8d8b84] mb-1">Logo Height ({form.logo_height_px}px)</label>
                <input type="range" min={22} max={72} value={form.logo_height_px} onChange={(e) => setForm({ ...form, logo_height_px: Number(e.target.value) })} className="w-full accent-[var(--brand-accent)]" />
              </div>
              <div>
                <label className="block text-[11px] text-[#8d8b84] mb-1">Fit</label>
                <select value={form.logo_fit} onChange={(e) => setForm({ ...form, logo_fit: e.target.value as any })} className="input-field py-1 text-xs w-28">
                  <option value="contain">Contain</option>
                  <option value="cover">Cover</option>
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-medium text-white">Favicon</label>
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-xl border border-white/10 bg-[#0b0b0e] flex items-center justify-center">
                {form.favicon_url ? (
                  <img src={form.favicon_url} alt="Favicon" className="h-8 w-8 object-contain" />
                ) : (
                  <span className="text-[10px] text-[#706e67]">Default</span>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <label className="btn-secondary text-xs py-1.5 px-3 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" /> Upload Favicon
                  <input type="file" accept="image/png,image/svg+xml,image/x-icon,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && uploadBrandAsset('favicon_url', e.target.files[0])} />
                </label>
                {form.favicon_url && (
                  <button type="button" onClick={() => setForm({ ...form, favicon_url: null })} className="text-xs text-red-400 hover:underline text-left">
                    Remove Favicon
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Colors */}
      <section className="glass-panel rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-white">Theme Colors</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { key: 'primary_color', label: 'Primary Background' },
            { key: 'secondary_color', label: 'Secondary Surface' },
            { key: 'accent_color', label: 'Gold / Amber Accent' },
          ].map((c) => (
            <div key={c.key} className="space-y-1.5">
              <label className="block text-xs text-[#9a9891]">{c.label}</label>
              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  value={(form as any)[c.key]}
                  onChange={(e) => setForm({ ...form, [c.key]: e.target.value })}
                  className="h-10 w-12 rounded-lg border border-white/15 bg-transparent cursor-pointer"
                />
                <input
                  value={(form as any)[c.key]}
                  onChange={(e) => setForm({ ...form, [c.key]: e.target.value })}
                  className="input-field font-mono-tech text-xs"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Homepage Hero & About */}
      <section className="glass-panel rounded-2xl p-6 space-y-5">
        <h2 className="font-display text-lg font-semibold text-white">Homepage Hero & About Page</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs text-[#9a9891] mb-1">Hero Headline</label>
            <input value={form.hero_title} onChange={(e) => setForm({ ...form, hero_title: e.target.value })} className="input-field" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-[#9a9891] mb-1">Hero Introduction</label>
            <textarea rows={2} value={form.hero_subtitle} onChange={(e) => setForm({ ...form, hero_subtitle: e.target.value })} className="input-field" />
          </div>
          <div className="flex items-center gap-3">
            <label className="btn-secondary text-xs py-2 cursor-pointer">
              <Upload className="h-3.5 w-3.5" /> Hero Background
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && uploadBrandAsset('hero_image_url', e.target.files[0])} />
            </label>
            {form.hero_image_url && <img src={form.hero_image_url} alt="Hero" className="h-10 w-16 rounded object-cover border border-white/10" />}
          </div>
          <div className="flex items-center gap-3">
            <label className="btn-secondary text-xs py-2 cursor-pointer">
              <Upload className="h-3.5 w-3.5" /> Creator Portrait
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && uploadBrandAsset('about_photo_url', e.target.files[0])} />
            </label>
            {form.about_photo_url && <img src={form.about_photo_url} alt="Creator" className="h-10 w-10 rounded-full object-cover border border-white/10" />}
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-[#9a9891] mb-1">About Introduction</label>
            <textarea rows={2} value={form.about_intro} onChange={(e) => setForm({ ...form, about_intro: e.target.value })} className="input-field text-sm" />
          </div>
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">Creative Approach</label>
            <textarea rows={3} value={form.about_approach} onChange={(e) => setForm({ ...form, about_approach: e.target.value })} className="input-field text-sm" />
          </div>
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">Creative Workflow</label>
            <textarea rows={3} value={form.about_workflow} onChange={(e) => setForm({ ...form, about_workflow: e.target.value })} className="input-field text-sm" />
          </div>
        </div>
      </section>

      {/* Contact & Social Links */}
      <section className="glass-panel rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-white">Contact & Social Links</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-field" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-field" />
          <input placeholder="WhatsApp Number (digits w/ country code)" value={form.whatsapp_number} onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })} className="input-field" />
          <input placeholder="Location / City" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="input-field" />
          <input placeholder="Instagram URL" value={form.instagram_url} onChange={(e) => setForm({ ...form, instagram_url: e.target.value })} className="input-field" />
          <input placeholder="YouTube URL" value={form.youtube_url} onChange={(e) => setForm({ ...form, youtube_url: e.target.value })} className="input-field" />
        </div>
      </section>

      {/* Testimonials Manager */}
      <section className="glass-panel rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-white">Homepage Testimonials</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newTestimonial.client_name || !newTestimonial.quote) return;
            await api.createTestimonial({ ...newTestimonial, is_featured: true, status: 'published' });
            setNewTestimonial({ client_name: '', client_role: '', quote: '', rating: 5 });
            showToast('Testimonial added.', 'success');
            setTestimonials(await api.getAdminTestimonials());
          }}
          className="grid grid-cols-1 sm:grid-cols-4 gap-3"
        >
          <input required placeholder="Client name" value={newTestimonial.client_name} onChange={(e) => setNewTestimonial({ ...newTestimonial, client_name: e.target.value })} className="input-field text-xs" />
          <input placeholder="Role / Shoot (e.g. BMW Owner)" value={newTestimonial.client_role} onChange={(e) => setNewTestimonial({ ...newTestimonial, client_role: e.target.value })} className="input-field text-xs" />
          <input required placeholder="Client quote..." value={newTestimonial.quote} onChange={(e) => setNewTestimonial({ ...newTestimonial, quote: e.target.value })} className="input-field text-xs" />
          <button type="submit" className="btn-primary text-xs py-2"><Plus className="h-3.5 w-3.5" /> Add Testimonial</button>
        </form>
        <div className="space-y-2">
          {testimonials.map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-black/25 p-3 text-xs">
              <div className="min-w-0">
                <p className="text-white font-medium">{t.client_name} <span className="text-[#8d8b84] font-normal">{t.client_role}</span></p>
                <p className="text-[#a5a39b] truncate">“{t.quote}”</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await api.deleteTestimonial(t.id);
                  setTestimonials((prev) => prev.filter((x) => x.id !== t.id));
                  showToast('Testimonial removed.', 'success');
                }}
                className="text-red-400 hover:text-red-300 p-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
