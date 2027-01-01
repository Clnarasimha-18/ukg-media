# UKG.MEDIA — Creator Portfolio & Business Management Website

A responsive, full-stack portfolio and business management web application for a photographer, videographer, and Instagram Reel creator.

## Key Features
- **Public Portfolio**: Cinematic Homepage, Photography Masonry Gallery with Lightbox, Videos Gallery (16:9 & 9:16), Instagram Reels page, dedicated **Creator Profile** (`/profile`), Dynamic Services & Pricing, Contact, and validated Booking Form with unique reference generation.
- **Private Admin Dashboard**: Triple-click **`UKG.MEDIA`** (top navbar or footer) or visit `/admin/login` directly. No public Login button or search engine indexing (`robots.txt` + `noindex`).
- **Media Management**: Drag-and-drop multi-file uploader, clear labels, inline **`+ New Category`** creator, built-in canvas image crop/rotate/brightness/contrast editor, drafts & publishing.
- **Business Tools**: Bookings workflow with status history & recorded payments, private Customer CRM, Quotations with live preview & branded PDF export, and real Analytics charts.
- **Free (₹0) Integrations**:
  - WhatsApp Click-to-Chat (`wa.me`) — **Active (Free)**
  - Gmail SMTP (`nodemailer` + free Google App Password)
  - Meta Instagram Graph API (free Creator/Business account)
  - Optional Supabase Auth + PostgreSQL (RLS) + Storage schema in `supabase/migrations/001_initial_schema.sql`

## Quick Start
```bash
npm install
npm run build
npm start
```
Or development mode: `npm run dev` (API on `:3001`, Vite on `:5173`).

See [CREATOR_GUIDE.md](./CREATOR_GUIDE.md) for the non-technical creator manual and [SETUP.md](./SETUP.md) for Supabase/Vercel/integration setup.

> **Security note:** Change the default local admin password immediately after first login (or set `ADMIN_EMAIL` / `ADMIN_INITIAL_PASSWORD` environment variables before deploying).
