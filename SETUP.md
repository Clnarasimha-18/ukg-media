# UKG.MEDIA — Setup, Database, Integrations & Deployment Guide

This application implements the full **Creator Portfolio & Business Management Website** specification.

## 1. Run Locally (Zero External Setup Required)

The local server uses Node's built-in `node:sqlite` (`data/ukg-media.db`) and persistent file storage (`data/uploads/`). No browser `localStorage` is used as a database.

```bash
npm install
npm run dev
```

- **Public website:** `http://localhost:5173`
- **Persistent API server:** `http://localhost:3001`
- **Admin Dashboard:** `http://localhost:5173/admin`

### Default Local Admin Account
Configured via `.env` (`ADMIN_EMAIL` / `ADMIN_INITIAL_PASSWORD`). On first local boot without env vars:
- **Email:** `admin@ukg.media`
- **Password:** `UKGMedia@2026`

Change this immediately after login inside **Admin → Website Settings → Admin Account Security**.

---

## 2. Production Cloud Setup (Supabase + Vercel)

### A. Supabase PostgreSQL, Auth, RLS & Storage
1. Create a Supabase project at https://supabase.com.
2. Open **SQL Editor → New Query**, paste and run `supabase/migrations/001_initial_schema.sql`.
   - Creates all tables (`admin_users`, `site_branding`, `categories`, `media_items`, `reels`, `services`, `testimonials`, `customers`, `bookings`, `booking_history`, `booking_payments`, `quotations`).
   - Enables strict **Row Level Security (RLS)** so public visitors can only read published portfolio items and submit bookings (`INSERT` with `status = 'New'`). Private customer records, notes, quotations, payments, and draft media are locked behind `public.is_admin()`.
   - Creates the `portfolio-media` public Storage bucket with admin-only write/update/delete policies.
3. In **Authentication → Users**, create your admin user, then register their UUID in `public.admin_users`:
   ```sql
   INSERT INTO public.admin_users (user_id, email, name, role)
   VALUES ('<USER-UUID-FROM-AUTH>', 'admin@yourdomain.com', 'Your Name', 'owner');
   ```
4. Copy your Project URL and Anon Key into `.env` (or Vercel Environment Variables):
   - `VITE_DATA_PROVIDER=supabase`
   - `VITE_SUPABASE_URL=...`
   - `VITE_SUPABASE_ANON_KEY=...`
   - `SUPABASE_SERVICE_ROLE_KEY=...` (server-side only — **never** prefix with `VITE_`)

### B. Vercel Deployment
1. Push this repository to GitHub and import into Vercel.
2. Build Command: `npm run build` | Output Directory: `dist`.
3. Add environment variables from `.env.example` under **Project Settings → Environment Variables**.
4. Serverless integration status endpoint is included at `api/integrations/status.js`.

> Note: When hosting the built-in Express + SQLite server on a VPS/Railway/Render instead of Vercel + Supabase, run `npm run build && npm start` and mount a persistent volume at `/data`.

---

## 3. Phase 2 — External Service Integrations

All three integrations are **explicitly marked Not Connected** until server-side credentials are configured and verified via **Admin → Website Settings → Check Live Connection**.

### Meta Instagram Graph API
Required server env vars:
- `META_INSTAGRAM_ACCESS_TOKEN` (long-lived token with `instagram_basic`, `instagram_manage_insights`, `pages_show_list`)
- `META_INSTAGRAM_BUSINESS_ACCOUNT_ID`
- `META_GRAPH_API_VERSION=v22.0`

Requires an eligible Instagram **Creator** or **Business** account linked to a Facebook Page. Until connected, Reels support manual metric entry visibly tagged **Manually Entered**.

### WhatsApp Business Platform
Required server env vars:
- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_BUSINESS_ACCOUNT_ID`
- `WHATSAPP_WEBHOOK_VERIFY_TOKEN`
- `CREATOR_WHATSAPP_NUMBER`

Until configured with approved Meta message templates, the app provides reliable click-to-chat WhatsApp links (`wa.me/...`).

### Email Notifications (Resend)
Required server env vars:
- `RESEND_API_KEY`
- `NOTIFICATION_FROM_EMAIL` (verified sender domain)
- `CREATOR_NOTIFICATION_EMAIL`

No email or WhatsApp message is ever reported as sent unless confirmed by the provider API.
