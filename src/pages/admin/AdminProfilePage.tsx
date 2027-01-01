import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  UserCircle2,
  Upload,
  Trash2,
  CheckCircle2,
  Image as ImageIcon,
  Film,
  Briefcase,
  Clapperboard,
  Palette,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';
import { api, uploadFilesWithProgress } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useBranding } from '../../contexts/BrandingContext';
import { useToast } from '../../contexts/ToastContext';
import type { SiteBranding } from '../../types';

export const AdminProfilePage: React.FC = () => {
  const { user, refreshUser, authMode, updatePassword } = useAuth();
  const { refreshBranding } = useBranding();
  const { showToast } = useToast();

  const [profile, setProfile] = useState<SiteBranding | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [acct, setAcct] = useState({
    name: user?.name || '',
    email: user?.email || '',
    current_password: '',
    new_password: '',
  });
  const [savingAcct, setSavingAcct] = useState(false);

  useEffect(() => {
    api
      .getAdminBranding()
      .then((b) => setProfile(b))
      .catch((err) => showToast(err.message || 'Failed to load profile.', 'error'));
  }, []);

  useEffect(() => {
    if (user) {
      setAcct((prev) => ({ ...prev, name: user.name || '', email: user.email || '' }));
    }
  }, [user]);

  const handlePhotoUpload = async (file: File) => {
    setUploadingPhoto(true);
    try {
      const [up] = await uploadFilesWithProgress([file]);
      setProfile((prev) => (prev ? { ...prev, about_photo_url: up.url } : prev));
      showToast('Profile photo uploaded. Click Save Profile to publish it.', 'info');
    } catch (err: any) {
      showToast(err.message || 'Could not upload photo.', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    try {
      const updated = await api.saveBranding('publish', {
        creator_name: profile.creator_name,
        brand_name: profile.brand_name,
        tagline: profile.tagline,
        about_photo_url: profile.about_photo_url,
        about_intro: profile.about_intro,
        about_approach: profile.about_approach,
        about_workflow: profile.about_workflow,
        email: profile.email,
        phone: profile.phone,
        whatsapp_number: profile.whatsapp_number,
        location: profile.location,
        instagram_url: profile.instagram_url,
        youtube_url: profile.youtube_url,
      });
      setProfile(updated);
      await refreshBranding();
      showToast('Profile updated and live on your website!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Could not save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAcct(true);
    try {
      if (authMode === 'supabase') {
        if (!acct.new_password || acct.new_password.length < 8) {
          throw new Error('Enter a new password of at least 8 characters.');
        }
        await updatePassword(acct.new_password);
      } else {
        await api.updateAccount({
          current_password: acct.current_password,
          new_password: acct.new_password || undefined,
          name: acct.name,
          email: acct.email,
        });
        await refreshUser();
      }
      setAcct((a) => ({ ...a, current_password: '', new_password: '' }));
      showToast('Login account updated successfully.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Could not update login account.', 'error');
    } finally {
      setSavingAcct(false);
    }
  };

  if (!profile) {
    return <div className="h-64 rounded-2xl bg-white/[0.04] animate-pulse" />;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[var(--brand-accent)]">Creator Studio</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white flex items-center gap-2.5">
            <UserCircle2 className="h-7 w-7 text-[var(--brand-accent)]" /> Edit Profile
          </h1>
          <p className="text-xs text-[#8d8b84] mt-1">
            Update your creator profile photo, bio, contact links, and jump directly to uploading photos, videos, and prices.
          </p>
        </div>
        <Link to="/profile" target="_blank" className="btn-secondary text-xs py-2 self-start sm:self-auto">
          <ExternalLink className="h-3.5 w-3.5" /> View Public Profile
        </Link>
      </div>

      {/* One-Click Studio Shortcuts */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { to: '/admin/photos', label: 'Upload Photos', icon: ImageIcon },
          { to: '/admin/videos', label: 'Upload Videos', icon: Film },
          { to: '/admin/services', label: 'Edit Prices', icon: Briefcase },
          { to: '/admin/reels', label: 'Manage Reels', icon: Clapperboard },
          { to: '/admin/branding', label: 'Logo & Colors', icon: Palette },
        ].map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="glass-panel rounded-2xl p-4 flex flex-col items-start gap-2.5 hover:border-[var(--brand-accent)]/45 transition group"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--brand-accent)]/12 text-[var(--brand-accent)] group-hover:bg-[var(--brand-accent)]/20 transition">
              <Icon className="h-4.5 w-4.5" />
            </span>
            <span className="text-xs font-semibold text-white">{label}</span>
          </Link>
        ))}
      </div>

      {/* Public Creator Profile Form */}
      <form onSubmit={handleSaveProfile} className="glass-panel rounded-2xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="flex items-center gap-4">
            <div className="h-20 w-20 rounded-2xl overflow-hidden border border-white/15 bg-[#0b0b0e] shrink-0 flex items-center justify-center">
              {profile.about_photo_url ? (
                <img src={profile.about_photo_url} alt={profile.creator_name} className="h-full w-full object-cover" />
              ) : (
                <UserCircle2 className="h-9 w-9 text-white/25" />
              )}
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-lg font-semibold text-white">Profile Photo</h2>
              <div className="flex flex-wrap items-center gap-2">
                <label className="btn-secondary text-xs py-1.5 px-3 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingPhoto ? 'Uploading...' : profile.about_photo_url ? 'Change Photo' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => e.target.files?.[0] && handlePhotoUpload(e.target.files[0])}
                  />
                </label>
                {profile.about_photo_url && (
                  <button
                    type="button"
                    onClick={() => setProfile({ ...profile, about_photo_url: null })}
                    className="text-xs text-red-400 hover:underline inline-flex items-center gap-1"
                  >
                    <Trash2 className="h-3 w-3" /> Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-primary self-start sm:self-center">
            <CheckCircle2 className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">Creator Name</label>
            <input
              value={profile.creator_name}
              onChange={(e) => setProfile({ ...profile, creator_name: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">Studio / Brand Name</label>
            <input
              value={profile.brand_name}
              onChange={(e) => setProfile({ ...profile, brand_name: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">Tagline</label>
            <input
              value={profile.tagline}
              onChange={(e) => setProfile({ ...profile, tagline: e.target.value })}
              className="input-field"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs text-[#9a9891] mb-1">About Introduction</label>
            <textarea
              rows={2}
              value={profile.about_intro}
              onChange={(e) => setProfile({ ...profile, about_intro: e.target.value })}
              className="input-field"
              placeholder="Introduce yourself and what you shoot..."
            />
          </div>
          <div className="sm:col-span-1 lg:col-span-2">
            <label className="block text-xs text-[#9a9891] mb-1">Creative Approach</label>
            <textarea
              rows={3}
              value={profile.about_approach}
              onChange={(e) => setProfile({ ...profile, about_approach: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">Creative Workflow</label>
            <textarea
              rows={3}
              value={profile.about_workflow}
              onChange={(e) => setProfile({ ...profile, about_workflow: e.target.value })}
              className="input-field"
            />
          </div>

          <div>
            <label className="block text-xs text-[#9a9891] mb-1">Public Email</label>
            <input
              type="email"
              value={profile.email}
              onChange={(e) => setProfile({ ...profile, email: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">Phone</label>
            <input
              value={profile.phone}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">WhatsApp Number (with country code)</label>
            <input
              value={profile.whatsapp_number}
              onChange={(e) => setProfile({ ...profile, whatsapp_number: e.target.value })}
              className="input-field"
              placeholder="9198XXXXXXXX"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">Location</label>
            <input
              value={profile.location}
              onChange={(e) => setProfile({ ...profile, location: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">Instagram URL</label>
            <input
              value={profile.instagram_url}
              onChange={(e) => setProfile({ ...profile, instagram_url: e.target.value })}
              className="input-field"
              placeholder="https://instagram.com/..."
            />
          </div>
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">YouTube URL</label>
            <input
              value={profile.youtube_url}
              onChange={(e) => setProfile({ ...profile, youtube_url: e.target.value })}
              className="input-field"
              placeholder="https://youtube.com/..."
            />
          </div>
        </div>
      </form>

      {/* Admin Login Credentials */}
      <form onSubmit={handleUpdateAccount} className="glass-panel rounded-2xl p-6 space-y-4 max-w-2xl">
        <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
          <ShieldCheck className="h-4.5 w-4.5 text-[var(--brand-accent)]" /> Admin Login Account
        </h2>
        <p className="text-xs text-[#8d8b84]">
          Signed in as <strong className="text-white">{user?.email}</strong> ({authMode === 'supabase' ? 'Supabase Auth' : 'Local Server Auth'}).
        </p>

        {authMode !== 'supabase' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#9a9891] mb-1">Account Display Name</label>
              <input value={acct.name} onChange={(e) => setAcct({ ...acct, name: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="block text-xs text-[#9a9891] mb-1">Login Email</label>
              <input type="email" value={acct.email} onChange={(e) => setAcct({ ...acct, email: e.target.value })} className="input-field" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#9a9891] mb-1">Current Password *</label>
              <input
                type="password"
                required
                value={acct.current_password}
                onChange={(e) => setAcct({ ...acct, current_password: e.target.value })}
                className="input-field"
              />
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs text-[#9a9891] mb-1">New Password (min 8 characters)</label>
          <input
            type="password"
            minLength={8}
            required={authMode === 'supabase'}
            value={acct.new_password}
            onChange={(e) => setAcct({ ...acct, new_password: e.target.value })}
            className="input-field max-w-sm"
            placeholder={authMode === 'supabase' ? 'Enter new password' : 'Leave blank to keep current password'}
          />
        </div>

        <button type="submit" disabled={savingAcct} className="btn-secondary text-xs py-2.5 px-5">
          {savingAcct ? 'Updating...' : 'Update Login Credentials'}
        </button>
      </form>
    </div>
  );
};
