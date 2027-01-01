import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { DATA_DIR, db } from './db.mjs';

const INTEGRATIONS_ENV_PATH = path.join(DATA_DIR, 'integrations.env');
const ALLOWED_ENV_KEYS = new Set([
  'GMAIL_USER',
  'GMAIL_APP_PASSWORD',
  'CREATOR_NOTIFICATION_EMAIL',
  'META_INSTAGRAM_ACCESS_TOKEN',
  'META_INSTAGRAM_BUSINESS_ACCOUNT_ID',
  'META_GRAPH_API_VERSION',
  'RESEND_API_KEY',
  'NOTIFICATION_FROM_EMAIL',
]);

export function loadSavedIntegrationsEnv() {
  if (!fs.existsSync(INTEGRATIONS_ENV_PATH)) return;
  try {
    const raw = fs.readFileSync(INTEGRATIONS_ENV_PATH, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx === -1) continue;
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      if (ALLOWED_ENV_KEYS.has(key) && val && !process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
    // Non-fatal
  }
}

export function saveIntegrationsEnv(updates) {
  const existing = {};
  if (fs.existsSync(INTEGRATIONS_ENV_PATH)) {
    try {
      const raw = fs.readFileSync(INTEGRATIONS_ENV_PATH, 'utf8');
      for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const idx = trimmed.indexOf('=');
        if (idx === -1) continue;
        const key = trimmed.slice(0, idx).trim();
        if (ALLOWED_ENV_KEYS.has(key)) existing[key] = trimmed.slice(idx + 1).trim();
      }
    } catch {
      // ignore
    }
  }

  for (const [k, v] of Object.entries(updates || {})) {
    if (!ALLOWED_ENV_KEYS.has(k)) continue;
    const clean = String(v ?? '').replace(/[\r\n]/g, '').trim();
    if (clean === '') {
      delete existing[k];
      delete process.env[k];
    } else {
      // Strip spaces from Gmail App Passwords automatically if pasted in 4x4 groups
      const finalVal = k === 'GMAIL_APP_PASSWORD' ? clean.replace(/\s+/g, '') : clean;
      existing[k] = finalVal;
      process.env[k] = finalVal;
    }
  }

  const lines = [
    '# Server-only free integration credentials (stored inside gitignored data/)',
    ...Object.entries(existing).map(([k, v]) => `${k}=${v}`),
  ];
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(INTEGRATIONS_ENV_PATH, lines.join('\n') + '\n', { encoding: 'utf8', mode: 0o600 });
}

function getGmailTransporter() {
  const user = (process.env.GMAIL_USER || '').trim();
  const pass = (process.env.GMAIL_APP_PASSWORD || '').trim();
  if (!user || !pass) return null;
  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user, pass },
  });
}

function getConfiguredWhatsAppNumber() {
  try {
    const row = db.prepare('SELECT whatsapp_number, phone FROM site_branding WHERE id = 1').get();
    const raw = (row?.whatsapp_number || row?.phone || '').replace(/[^\d]/g, '');
    return raw || '';
  } catch {
    return '';
  }
}

export function getIntegrationsStatus() {
  const checkedAt = new Date().toISOString();

  // 1. Free WhatsApp Click-to-Chat (₹0 forever)
  const waDigits = getConfiguredWhatsAppNumber();
  const waConfigured = waDigits.length >= 7;

  // 2. Free Meta Instagram Graph API (₹0 forever)
  const metaRequired = ['META_INSTAGRAM_ACCESS_TOKEN', 'META_INSTAGRAM_BUSINESS_ACCOUNT_ID'];
  const metaMissing = metaRequired.filter((k) => !process.env[k] || !String(process.env[k]).trim());

  // 3. Free Gmail SMTP (₹0, no domain required!)
  const gmailRequired = ['GMAIL_USER', 'GMAIL_APP_PASSWORD'];
  const gmailMissing = gmailRequired.filter((k) => !process.env[k] || !String(process.env[k]).trim());

  // Optional Resend Free Tier fallback
  const resendConnected = Boolean(process.env.RESEND_API_KEY && process.env.NOTIFICATION_FROM_EMAIL);

  return [
    {
      provider: 'whatsapp_click_to_chat',
      name: 'WhatsApp Click-to-Chat',
      connected: waConfigured,
      status_label: waConfigured ? 'Active (Free)' : 'Add Number',
      cost_label: 'Free (₹0 forever)',
      missing_vars: waConfigured ? [] : ['WHATSAPP_NUMBER (in Edit Profile)'],
      required_vars: ['WhatsApp Number in Edit Profile'],
      notes: waConfigured
        ? `Using your free wa.me link (+${waDigits}) across Contact, Bookings, Customers, and Quotations. Zero per-message charges or GST.`
        : 'Add your WhatsApp number inside Admin → Edit Profile to enable unlimited free click-to-chat links (zero API fees).',
      last_checked_at: checkedAt,
    },
    {
      provider: 'gmail_smtp',
      name: 'Free Email (Gmail SMTP)',
      connected: gmailMissing.length === 0,
      status_label:
        gmailMissing.length === 0
          ? 'Connected'
          : gmailMissing.length === gmailRequired.length
          ? 'Not Connected'
          : 'Configuration Incomplete',
      cost_label: 'Free (₹0 · ~500 emails/day)',
      missing_vars: gmailMissing,
      required_vars: [...gmailRequired, 'CREATOR_NOTIFICATION_EMAIL'],
      notes:
        'Sends real booking confirmations and quotation emails from your own @gmail.com using a free Google App Password — no custom domain or paid plan needed.' +
        (resendConnected ? ' (Resend API is also configured as fallback.)' : ''),
      last_checked_at: checkedAt,
    },
    {
      provider: 'meta_instagram',
      name: 'Meta Instagram Graph API',
      connected: metaMissing.length === 0,
      status_label:
        metaMissing.length === 0
          ? 'Connected'
          : metaMissing.length === metaRequired.length
          ? 'Not Connected'
          : 'Configuration Incomplete',
      cost_label: 'Free (₹0 forever)',
      missing_vars: metaMissing,
      required_vars: [...metaRequired, 'META_GRAPH_API_VERSION'],
      notes:
        '100% free official Meta API for Instagram Creator/Business accounts. Until your free token is added, Reel metrics remain manual-only and clearly labelled.',
      last_checked_at: checkedAt,
    },
  ];
}

export async function verifyIntegrationLive(provider) {
  if (provider === 'whatsapp_click_to_chat') {
    const waDigits = getConfiguredWhatsAppNumber();
    if (waDigits.length < 7) {
      return {
        ok: false,
        status_label: 'Add Number',
        message: 'Add your WhatsApp number in Admin → Edit Profile first.',
      };
    }
    return {
      ok: true,
      status_label: 'Active (Free)',
      message: `Click-to-Chat is active for +${waDigits} (https://wa.me/${waDigits}). Cost: ₹0.`,
    };
  }

  if (provider === 'gmail_smtp') {
    const transporter = getGmailTransporter();
    if (!transporter) {
      return {
        ok: false,
        status_label: 'Not Connected',
        message: 'Not connected. Add your Gmail address and free 16-character Google App Password below.',
      };
    }
    try {
      await transporter.verify();
      return {
        ok: true,
        status_label: 'Connected',
        message: `Gmail SMTP verified for ${process.env.GMAIL_USER}. Automated emails are ready (₹0).`,
      };
    } catch (err) {
      return {
        ok: false,
        status_label: 'Configuration Incomplete',
        message: `Gmail SMTP verification failed: ${err.message}. Make sure 2-Step Verification is ON and use an App Password (not your normal Gmail password).`,
      };
    }
  }

  if (provider === 'meta_instagram') {
    const list = getIntegrationsStatus();
    const status = list.find((i) => i.provider === 'meta_instagram');
    if (!status?.connected) {
      return {
        ok: false,
        status_label: status?.status_label || 'Not Connected',
        message: `Not connected. Missing: ${(status?.missing_vars || []).join(', ')}. Add your free Meta token below.`,
      };
    }
    try {
      const version = process.env.META_GRAPH_API_VERSION || 'v22.0';
      const url = `https://graph.facebook.com/${version}/${encodeURIComponent(
        process.env.META_INSTAGRAM_BUSINESS_ACCOUNT_ID
      )}?fields=id,username,followers_count,media_count&access_token=${encodeURIComponent(
        process.env.META_INSTAGRAM_ACCESS_TOKEN
      )}`;
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) {
        return {
          ok: false,
          status_label: 'Configuration Incomplete',
          message: data?.error?.message || `Meta API returned HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        status_label: 'Connected',
        message: `Verified @${data.username || data.id} (${data.media_count ?? 0} posts). Cost: ₹0.`,
        data,
      };
    } catch (err) {
      return {
        ok: false,
        status_label: 'Configuration Incomplete',
        message: `Live check failed: ${err.message}`,
      };
    }
  }

  return { ok: false, status_label: 'Unknown', message: 'Unknown integration provider.' };
}

export async function dispatchNotificationHook(eventType, payload) {
  const now = new Date().toISOString();
  const waDigits = getConfiguredWhatsAppNumber();

  const result = {
    email: { sent: false, status: 'not_connected', message: '' },
    whatsapp: {
      sent: false,
      status: waDigits ? 'click_to_chat_ready' : 'not_connected',
      message: waDigits
        ? 'Free WhatsApp click-to-chat link is ready (zero API cost).'
        : 'Add a WhatsApp number in Edit Profile to enable free click-to-chat.',
    },
  };

  // Priority 1: Free Gmail SMTP (no custom domain needed!)
  const transporter = getGmailTransporter();
  if (transporter && payload.to_email) {
    try {
      await transporter.sendMail({
        from: process.env.GMAIL_USER,
        to: payload.to_email,
        subject: payload.subject || `Booking update — ${eventType}`,
        text: payload.text || JSON.stringify(payload),
      });
      // Notify creator as well on new booking requests
      const creatorEmail = process.env.CREATOR_NOTIFICATION_EMAIL || process.env.GMAIL_USER;
      if (eventType === 'booking_created' && creatorEmail && creatorEmail !== payload.to_email) {
        await transporter
          .sendMail({
            from: process.env.GMAIL_USER,
            to: creatorEmail,
            subject: `[New Booking] ${payload.reference || ''}`,
            text: payload.text || JSON.stringify(payload),
          })
          .catch(() => {});
      }
      result.email = { sent: true, status: 'sent', message: 'Email sent via free Gmail SMTP.' };
    } catch (err) {
      result.email = { sent: false, status: 'failed', message: `Gmail SMTP error: ${err.message}` };
    }
  } else if (process.env.RESEND_API_KEY && process.env.NOTIFICATION_FROM_EMAIL && payload.to_email) {
    // Priority 2: Optional Resend Free Tier fallback
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.NOTIFICATION_FROM_EMAIL,
          to: [payload.to_email],
          subject: payload.subject || `Booking update — ${eventType}`,
          text: payload.text || JSON.stringify(payload),
        }),
      });
      if (res.ok) {
        result.email = { sent: true, status: 'sent', message: 'Email confirmed by Resend.' };
      } else {
        const body = await res.text();
        result.email = { sent: false, status: 'failed', message: `Resend HTTP ${res.status}: ${body.slice(0, 120)}` };
      }
    } catch (err) {
      result.email = { sent: false, status: 'failed', message: err.message };
    }
  } else {
    result.email.message = 'Free Gmail SMTP not configured yet. Add Gmail + App Password in Website Settings.';
  }

  try {
    db.prepare(`
      INSERT INTO integration_logs (id, provider, event_type, status, message, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      crypto.randomUUID(),
      'notification_hooks',
      eventType,
      result.email.sent ? 'sent' : 'not_connected',
      `email:${result.email.status} | whatsapp:${result.whatsapp.status}`,
      now
    );
  } catch {
    // Non-blocking audit log
  }

  return result;
}
