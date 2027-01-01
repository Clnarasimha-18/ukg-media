import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Settings, ShieldCheck, RefreshCw, Download, PlugZap, Save, MessageCircle, ExternalLink } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useBranding } from '../../contexts/BrandingContext';
import { useToast } from '../../contexts/ToastContext';
import { buildWhatsAppLink, formatDateTime } from '../../lib/utils';
import { ConnectionBadge } from '../../components/StatusBadge';
import type { IntegrationStatus } from '../../types';

export const AdminSettingsPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { branding } = useBranding();
  const { showToast } = useToast();
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [checking, setChecking] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [verifyResults, setVerifyResults] = useState<Record<string, { ok: boolean; message: string }>>({});

  // Server-side-only secret inputs (cleared immediately after save; never returned by GET)
  const [gmailForm, setGmailForm] = useState({
    GMAIL_USER: '',
    GMAIL_APP_PASSWORD: '',
    CREATOR_NOTIFICATION_EMAIL: '',
  });
  const [metaForm, setMetaForm] = useState({
    META_INSTAGRAM_ACCESS_TOKEN: '',
    META_INSTAGRAM_BUSINESS_ACCOUNT_ID: '',
  });

  const [acct, setAcct] = useState({
    name: user?.name || '',
    email: user?.email || '',
    current_password: '',
    new_password: '',
  });
  const [savingAcct, setSavingAcct] = useState(false);

  const load = async () => {
    try {
      const res = await api.getIntegrations();
      setIntegrations(res.integrations);
      setLogs(res.logs);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleVerify = async (provider: string) => {
    setChecking(provider);
    try {
      const res = await api.verifyIntegration(provider);
      setVerifyResults((prev) => ({ ...prev, [provider]: { ok: res.ok, message: res.message } }));
      showToast(res.message, res.ok ? 'success' : 'error');
      await load();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setChecking(null);
    }
  };

  const handleSaveFreeConfig = async (provider: 'gmail_smtp' | 'meta_instagram', updates: Record<string, string>) => {
    setSavingKey(provider);
    try {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(updates)) {
        if (v.trim()) cleaned[k] = v.trim();
      }
      if (Object.keys(cleaned).length === 0) {
        showToast('Enter your credentials before saving.', 'error');
        return;
      }
      await api.configureIntegrations(cleaned);
      if (provider === 'gmail_smtp') {
        setGmailForm({ GMAIL_USER: '', GMAIL_APP_PASSWORD: '', CREATOR_NOTIFICATION_EMAIL: '' });
      } else {
        setMetaForm({ META_INSTAGRAM_ACCESS_TOKEN: '', META_INSTAGRAM_BUSINESS_ACCOUNT_ID: '' });
      }
      showToast('Saved securely on the server. Running live check...', 'info');
      await handleVerify(provider);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSavingKey(null);
    }
  };

  const handleUpdateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAcct(true);
    try {
      await api.updateAccount({
        current_password: acct.current_password,
        new_password: acct.new_password || undefined,
        name: acct.name,
        email: acct.email,
      });
      await refreshUser();
      setAcct((a) => ({ ...a, current_password: '', new_password: '' }));
      showToast('Admin account credentials updated.', 'success');
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSavingAcct(false);
    }
  };

  const waTestLink = buildWhatsAppLink(
    branding.whatsapp_number || branding.phone,
    `Test message from ${branding.brand_name} — Free WhatsApp Click-to-Chat is working!`
  );

  return (
    <div className="space-y-8">
      <div>
        <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[var(--brand-accent)]">System & Security</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-white flex items-center gap-2.5">
          <Settings className="h-7 w-7 text-[var(--brand-accent)]" /> Website Settings
        </h1>
        <p className="text-xs text-[#8d8b84] mt-1">
          All integrations below are configured for <strong>₹0 / free-of-cost operation</strong>. Paid APIs are not required.
        </p>
      </div>

      {/* Free (₹0) Integrations */}
      <section className="glass-panel rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <PlugZap className="h-4.5 w-4.5 text-[var(--brand-accent)]" /> Free Integrations (₹0 / Month)
            </h2>
            <p className="text-xs text-[#8d8b84] mt-0.5">
              Credentials are stored strictly server-side (`data/integrations.env`, gitignored) and never exposed in frontend code.
            </p>
          </div>
          <button type="button" onClick={load} className="btn-secondary text-xs py-1.5 self-start sm:self-auto">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {integrations.map((int) => {
            const vr = verifyResults[int.provider];
            return (
              <div key={int.provider} className="rounded-2xl border border-white/10 bg-black/30 p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-semibold text-white">{int.name}</h3>
                      {int.cost_label && (
                        <span className="inline-block mt-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono-tech text-[10px] text-emerald-300">
                          {int.cost_label}
                        </span>
                      )}
                    </div>
                    <ConnectionBadge connected={int.connected} label={int.status_label} />
                  </div>

                  <p className="text-xs leading-relaxed text-[#9a9891]">{int.notes}</p>

                  {/* Provider-specific Free Setup Form */}
                  {int.provider === 'whatsapp_click_to_chat' && (
                    <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3 space-y-2 text-xs">
                      <p className="text-[#cfcdc5]">No Meta business billing, no template fees, no 18% GST.</p>
                      <div className="flex flex-wrap gap-2">
                        <Link to="/admin/profile" className="btn-secondary text-xs py-1.5 px-3">
                          Update Number
                        </Link>
                        {waTestLink && (
                          <a href={waTestLink} target="_blank" rel="noreferrer" className="btn-primary text-xs py-1.5 px-3">
                            <MessageCircle className="h-3.5 w-3.5" /> Test WhatsApp
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {int.provider === 'gmail_smtp' && (
                    <div className="space-y-2 border-t border-white/10 pt-3">
                      <p className="text-[11px] text-[#b5b3ac]">
                        Free setup: Enable 2-Step Verification on Google → create a free{' '}
                        <a
                          href="https://myaccount.google.com/apppasswords"
                          target="_blank"
                          rel="noreferrer"
                          className="text-[var(--brand-accent)] underline inline-flex items-center gap-0.5"
                        >
                          App Password <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </p>
                      <input
                        type="email"
                        placeholder="Your Gmail (e.g. you@gmail.com)"
                        value={gmailForm.GMAIL_USER}
                        onChange={(e) => setGmailForm({ ...gmailForm, GMAIL_USER: e.target.value })}
                        className="input-field text-xs py-2"
                      />
                      <input
                        type="password"
                        placeholder="16-char Google App Password"
                        value={gmailForm.GMAIL_APP_PASSWORD}
                        onChange={(e) => setGmailForm({ ...gmailForm, GMAIL_APP_PASSWORD: e.target.value })}
                        className="input-field text-xs py-2"
                      />
                      <input
                        type="email"
                        placeholder="Alert email (optional, defaults to Gmail)"
                        value={gmailForm.CREATOR_NOTIFICATION_EMAIL}
                        onChange={(e) => setGmailForm({ ...gmailForm, CREATOR_NOTIFICATION_EMAIL: e.target.value })}
                        className="input-field text-xs py-2"
                      />
                      <button
                        type="button"
                        disabled={savingKey === 'gmail_smtp'}
                        onClick={() => handleSaveFreeConfig('gmail_smtp', gmailForm)}
                        className="btn-primary w-full py-2 text-xs"
                      >
                        <Save className="h-3.5 w-3.5" />
                        {savingKey === 'gmail_smtp' ? 'Saving...' : 'Save & Verify Gmail'}
                      </button>
                    </div>
                  )}

                  {int.provider === 'meta_instagram' && (
                    <div className="space-y-2 border-t border-white/10 pt-3">
                      <p className="text-[11px] text-[#b5b3ac]">
                        Free setup: Switch IG to a Creator account → create a free app at{' '}
                        <a
                          href="https://developers.facebook.com/apps/"
                          target="_blank"
                          rel="noreferrer"
                          className="text-[var(--brand-accent)] underline inline-flex items-center gap-0.5"
                        >
                          Meta Developers <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </p>
                      <input
                        type="password"
                        placeholder="Long-lived Meta Access Token"
                        value={metaForm.META_INSTAGRAM_ACCESS_TOKEN}
                        onChange={(e) => setMetaForm({ ...metaForm, META_INSTAGRAM_ACCESS_TOKEN: e.target.value })}
                        className="input-field text-xs py-2"
                      />
                      <input
                        placeholder="Instagram Business/Creator Account ID"
                        value={metaForm.META_INSTAGRAM_BUSINESS_ACCOUNT_ID}
                        onChange={(e) => setMetaForm({ ...metaForm, META_INSTAGRAM_BUSINESS_ACCOUNT_ID: e.target.value })}
                        className="input-field text-xs py-2"
                      />
                      <button
                        type="button"
                        disabled={savingKey === 'meta_instagram'}
                        onClick={() => handleSaveFreeConfig('meta_instagram', metaForm)}
                        className="btn-primary w-full py-2 text-xs"
                      >
                        <Save className="h-3.5 w-3.5" />
                        {savingKey === 'meta_instagram' ? 'Saving...' : 'Save & Verify Instagram'}
                      </button>
                    </div>
                  )}

                  {vr && (
                    <div
                      className={`rounded-xl border p-2.5 text-[11px] ${
                        vr.ok
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                      }`}
                    >
                      {vr.message}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleVerify(int.provider)}
                  disabled={checking === int.provider}
                  className="btn-secondary w-full py-2 text-xs"
                >
                  {checking === int.provider ? 'Checking...' : 'Check Live Connection'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Account & Security */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleUpdateAccount} className="glass-panel rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
            <ShieldCheck className="h-4.5 w-4.5 text-[var(--brand-accent)]" /> Admin Account Security
          </h2>
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">Display Name</label>
            <input value={acct.name} onChange={(e) => setAcct({ ...acct, name: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">Admin Email</label>
            <input type="email" value={acct.email} onChange={(e) => setAcct({ ...acct, email: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">Current Password *</label>
            <input type="password" required value={acct.current_password} onChange={(e) => setAcct({ ...acct, current_password: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="block text-xs text-[#9a9891] mb-1">New Password (optional, min 8 chars)</label>
            <input type="password" minLength={8} value={acct.new_password} onChange={(e) => setAcct({ ...acct, new_password: e.target.value })} className="input-field" />
          </div>
          <button type="submit" disabled={savingAcct} className="btn-primary">
            {savingAcct ? 'Updating...' : 'Update Credentials'}
          </button>
        </form>

        <div className="space-y-6">
          <div className="glass-panel rounded-2xl p-6 space-y-3">
            <h2 className="font-display text-lg font-semibold text-white">Backup & Export</h2>
            <p className="text-xs text-[#9a9891]">
              Download a full JSON snapshot of branding, categories, media metadata, Reels, services, customers, bookings, and quotations.
            </p>
            <a href="/api/admin/export" className="btn-secondary text-xs py-2.5 px-5 inline-flex">
              <Download className="h-4 w-4" /> Download JSON Backup
            </a>
          </div>

          <div className="glass-panel rounded-2xl p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-white">Recent Integration Log</h2>
            {logs.length === 0 ? (
              <p className="text-xs text-[#8d8b84]">No integration checks recorded yet.</p>
            ) : (
              <div className="max-h-40 overflow-y-auto space-y-2">
                {logs.map((l) => (
                  <div key={l.id} className="border-b border-white/[0.06] pb-2 text-[11px]">
                    <span className="font-mono-tech text-[var(--brand-accent)]">{l.provider}</span> · <span className="text-white">{l.status}</span>
                    <p className="text-[#8d8b84]">{l.message} ({formatDateTime(l.created_at)})</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
