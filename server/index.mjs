import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import {
  DATA_DIR,
  ROOT_DIR,
  UPLOADS_DIR,
  db,
  generateBookingReference,
  generateQuoteNumber,
  hashPassword,
  initDatabase,
  slugify,
  verifyPassword,
} from './db.mjs';
import {
  dispatchNotificationHook,
  getIntegrationsStatus,
  loadSavedIntegrationsEnv,
  saveIntegrationsEnv,
  verifyIntegrationLive,
} from './integrations.mjs';

initDatabase();
loadSavedIntegrationsEnv();

const app = express();
const PORT = Number(process.env.PORT || 3001);
const SESSION_COOKIE = 'ukg_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB || 50);

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// Static security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Serve uploaded media files
app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    maxAge: '7d',
    etag: true,
    setHeaders: (res, filePath) => {
      if (filePath.toLowerCase().endsWith('.svg')) {
        res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline';");
      }
    },
  })
);

// File upload config (validate mime types & extension safely)
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'image/heic',
  'image/heif',
]);
const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '') || '.bin';
    const base = slugify(path.basename(file.originalname || 'file', ext)).slice(0, 40);
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${base}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_TYPES.has(file.mimetype) || ALLOWED_VIDEO_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type (${file.mimetype}). Allowed: JPG, PNG, WebP, GIF, SVG, HEIC, MP4, MOV, WebM.`));
    }
  },
});

// --- Cookie & Auth Helpers ---
function parseCookies(header) {
  const cookies = {};
  if (!header) return cookies;
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    cookies[k] = decodeURIComponent(v);
  });
  return cookies;
}

function getSessionUser(req) {
  const cookies = parseCookies(req.headers.cookie);
  let token = cookies[SESSION_COOKIE];
  if (!token && req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.slice(7).trim();
  }
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT s.token, s.expires_at, u.id, u.email, u.name, u.role
       FROM sessions s JOIN admin_users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token);
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  return { id: row.id, email: row.email, name: row.name, role: row.role, token: row.token };
}

function requireAdmin(req, res, next) {
  const user = getSessionUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
  }
  req.user = user;
  next();
}

function setSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === 'production' && process.env.ALLOW_INSECURE_COOKIE !== 'true';
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [`${SESSION_COOKIE}=${encodeURIComponent(token)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAge}`];
  if (secure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function formatBranding(row, includeDraft = false) {
  if (!row) return null;
  let draft = null;
  if (row.draft_json) {
    try {
      draft = JSON.parse(row.draft_json);
    } catch {
      draft = null;
    }
  }
  const base = {
    id: row.id,
    brand_name: row.brand_name,
    creator_name: row.creator_name,
    tagline: row.tagline,
    description: row.description,
    logo_url: row.logo_url,
    logo_height_px: Number(row.logo_height_px || 36),
    logo_fit: row.logo_fit || 'contain',
    favicon_url: row.favicon_url,
    primary_color: row.primary_color,
    secondary_color: row.secondary_color,
    accent_color: row.accent_color,
    hero_title: row.hero_title,
    hero_subtitle: row.hero_subtitle,
    hero_image_url: row.hero_image_url,
    about_photo_url: row.about_photo_url,
    about_intro: row.about_intro,
    about_approach: row.about_approach,
    about_workflow: row.about_workflow,
    email: row.email,
    phone: row.phone,
    whatsapp_number: row.whatsapp_number,
    location: row.location,
    instagram_url: row.instagram_url,
    youtube_url: row.youtube_url,
    twitter_url: row.twitter_url,
    facebook_url: row.facebook_url,
    currency_symbol: row.currency_symbol || '₹',
    is_published: Boolean(row.is_published),
    has_unpublished_draft: Boolean(draft),
    updated_at: row.updated_at,
    published_at: row.published_at,
  };
  if (includeDraft) base.draft = draft;
  return base;
}

function formatCategory(row) {
  return {
    ...row,
    is_enabled: Boolean(row.is_enabled),
    media_count: row.media_count !== undefined ? Number(row.media_count) : undefined,
  };
}

function formatMedia(row) {
  return { ...row, is_featured: Boolean(row.is_featured) };
}

function formatReel(row) {
  return { ...row, is_featured: Boolean(row.is_featured) };
}

function formatService(row) {
  let packages = [];
  try {
    packages = JSON.parse(row.packages_json || '[]');
  } catch {
    packages = [];
  }
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    cover_image_url: row.cover_image_url,
    base_price: row.base_price !== null && row.base_price !== undefined ? Number(row.base_price) : null,
    discount_percent: Number(row.discount_percent || 0),
    show_price: Boolean(row.show_price),
    is_available: Boolean(row.is_available),
    status: row.status,
    sort_order: Number(row.sort_order || 0),
    packages,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function formatQuotation(row) {
  let items = [];
  try {
    items = JSON.parse(row.items_json || '[]');
  } catch {
    items = [];
  }
  return {
    id: row.id,
    quote_number: row.quote_number,
    customer_id: row.customer_id,
    customer_name: row.customer_name,
    customer_email: row.customer_email,
    customer_phone: row.customer_phone,
    booking_id: row.booking_id,
    items,
    subtotal: Number(row.subtotal || 0),
    discount_amount: Number(row.discount_amount || 0),
    additional_charges: Number(row.additional_charges || 0),
    total_amount: Number(row.total_amount || 0),
    description: row.description,
    terms: row.terms,
    valid_until: row.valid_until,
    status: row.status,
    delivery_channel: row.delivery_channel,
    delivery_status: row.delivery_status,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function safeUnlinkUpload(url) {
  if (!url || typeof url !== 'string' || !url.startsWith('/uploads/')) return;
  const filename = path.basename(url);
  const full = path.join(UPLOADS_DIR, filename);
  if (full.startsWith(UPLOADS_DIR) && fs.existsSync(full)) {
    try {
      fs.unlinkSync(full);
    } catch {
      // ignore unlink error
    }
  }
}

// --- HEALTH ---
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, provider: 'local', timestamp: new Date().toISOString() });
});

// ==============================================================================
// PUBLIC ROUTES (Published content only, zero private customer/admin data)
// ==============================================================================
app.get('/api/public/branding', (_req, res) => {
  const row = db.prepare('SELECT * FROM site_branding WHERE id = 1').get();
  res.json(formatBranding(row, false));
});

app.get('/api/public/categories', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM media_items m WHERE m.category_id = c.id AND m.status = 'published') AS media_count
       FROM categories c WHERE c.is_enabled = 1 ORDER BY c.sort_order ASC, c.name ASC`
    )
    .all();
  res.json(rows.map(formatCategory));
});

app.get('/api/public/media', (req, res) => {
  const { type, category_id, featured, search } = req.query;
  const where = ["m.status = 'published'"];
  const params = [];
  if (type === 'photo' || type === 'video') {
    where.push('m.type = ?');
    params.push(type);
  }
  if (category_id && category_id !== 'all') {
    where.push('m.category_id = ?');
    params.push(String(category_id));
  }
  if (featured === 'true' || featured === '1') {
    where.push('m.is_featured = 1');
  }
  if (search && String(search).trim()) {
    where.push('(m.title LIKE ? OR m.subject_name LIKE ? OR m.location LIKE ? OR m.description LIKE ?)');
    const q = `%${String(search).trim()}%`;
    params.push(q, q, q, q);
  }
  const sql = `
    SELECT m.*, c.name AS category_name
    FROM media_items m
    LEFT JOIN categories c ON c.id = m.category_id
    WHERE ${where.join(' AND ')}
    ORDER BY m.sort_order ASC, m.created_at DESC
  `;
  const rows = db.prepare(sql).all(...params);
  res.json(rows.map(formatMedia));
});

app.get('/api/public/reels', (req, res) => {
  const { featured, category_id } = req.query;
  const where = ["r.status = 'published'"];
  const params = [];
  if (featured === 'true' || featured === '1') where.push('r.is_featured = 1');
  if (category_id && category_id !== 'all') {
    where.push('r.category_id = ?');
    params.push(String(category_id));
  }
  const rows = db
    .prepare(
      `SELECT r.*, c.name AS category_name
       FROM reels r LEFT JOIN categories c ON c.id = r.category_id
       WHERE ${where.join(' AND ')}
       ORDER BY r.sort_order ASC, r.created_at DESC`
    )
    .all(...params);
  res.json(rows.map(formatReel));
});

app.get('/api/public/services', (_req, res) => {
  const rows = db
    .prepare("SELECT * FROM services WHERE status = 'published' ORDER BY sort_order ASC, created_at ASC")
    .all();
  res.json(rows.map(formatService));
});

app.get('/api/public/testimonials', (_req, res) => {
  const rows = db
    .prepare("SELECT * FROM testimonials WHERE status = 'published' ORDER BY sort_order ASC, created_at DESC")
    .all();
  res.json(rows.map((r) => ({ ...r, is_featured: Boolean(r.is_featured) })));
});

// Public booking submission (validates fields, snapshots agreed price, upserts customer)
app.post('/api/public/bookings', async (req, res) => {
  const {
    customer_name,
    phone,
    whatsapp,
    email,
    service_id,
    package_name,
    event_name,
    event_type,
    preferred_date,
    location,
    description,
    special_requirements,
  } = req.body || {};

  const errors = [];
  if (!customer_name || String(customer_name).trim().length < 2) errors.push('Customer name is required.');
  if (!phone || String(phone).trim().length < 7) errors.push('A valid phone number is required.');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) errors.push('A valid email address is required.');
  if (!event_name || String(event_name).trim().length < 2) errors.push('Event name or type is required.');
  if (!preferred_date || !/^\d{4}-\d{2}-\d{2}$/.test(String(preferred_date).trim())) errors.push('A valid preferred date is required.');
  if (!location || String(location).trim().length < 2) errors.push('Event location is required.');
  if (errors.length > 0) return res.status(400).json({ error: errors.join(' ') });

  const cleanEmail = String(email).trim().toLowerCase();
  const cleanPhone = String(phone).trim();
  const cleanWA = String(whatsapp || phone).trim();
  const cleanName = String(customer_name).trim();
  const now = new Date().toISOString();

  // Resolve service & snapshot price (never rely on client-supplied price!)
  let serviceNameSnapshot = 'General Inquiry';
  let packageNameSnapshot = String(package_name || '').trim();
  let agreedPriceSnapshot = null;
  let validServiceId = null;

  if (service_id) {
    const svcRow = db.prepare("SELECT * FROM services WHERE id = ? AND status = 'published'").get(String(service_id));
    if (svcRow) {
      validServiceId = svcRow.id;
      serviceNameSnapshot = svcRow.name;
      const svc = formatService(svcRow);
      if (packageNameSnapshot && Array.isArray(svc.packages)) {
        const pkg = svc.packages.find((p) => p.name.toLowerCase() === packageNameSnapshot.toLowerCase() || p.tier.toLowerCase() === packageNameSnapshot.toLowerCase());
        if (pkg && pkg.show_price && pkg.price !== null) {
          agreedPriceSnapshot = Number(pkg.price);
        }
      }
      if (agreedPriceSnapshot === null && svc.show_price && svc.base_price !== null) {
        const discount = Number(svc.discount_percent || 0);
        agreedPriceSnapshot = Math.round(svc.base_price * (1 - discount / 100) * 100) / 100;
      }
    }
  }

  // Find or create customer record
  let customer = db
    .prepare('SELECT id FROM customers WHERE lower(email) = ? OR (phone != ? AND phone = ?)')
    .get(cleanEmail, '', cleanPhone);
  let customerId;
  if (customer) {
    customerId = customer.id;
    db.prepare('UPDATE customers SET name = ?, phone = ?, whatsapp = ?, updated_at = ? WHERE id = ?').run(
      cleanName,
      cleanPhone,
      cleanWA,
      now,
      customerId
    );
  } else {
    customerId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO customers (id, name, phone, whatsapp, email, private_notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, '', ?, ?)`
    ).run(customerId, cleanName, cleanPhone, cleanWA, cleanEmail, now, now);
  }

  const bookingId = crypto.randomUUID();
  const reference = generateBookingReference();

  db.prepare(`
    INSERT INTO bookings (
      id, reference, customer_id, customer_name, phone, whatsapp, email,
      service_id, service_name_snapshot, package_name_snapshot, agreed_price_snapshot,
      event_name, event_type, preferred_date, location, description, special_requirements,
      status, private_notes, paid_amount, payment_status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New', '', 0, 'unpaid', ?, ?)
  `).run(
    bookingId,
    reference,
    customerId,
    cleanName,
    cleanPhone,
    cleanWA,
    cleanEmail,
    validServiceId,
    serviceNameSnapshot,
    packageNameSnapshot,
    agreedPriceSnapshot,
    String(event_name).trim(),
    String(event_type || '').trim(),
    String(preferred_date).trim(),
    String(location).trim(),
    String(description || '').trim(),
    String(special_requirements || '').trim(),
    now,
    now
  );

  db.prepare(
    `INSERT INTO booking_history (id, booking_id, old_status, new_status, note, changed_by, created_at)
     VALUES (?, ?, NULL, 'New', 'Booking request submitted via website', 'customer', ?)`
  ).run(crypto.randomUUID(), bookingId, now);

  // Trigger notification hooks (honestly reports not_connected if credentials aren't configured)
  const notifications = await dispatchNotificationHook('booking_created', {
    reference,
    to_email: cleanEmail,
    subject: `Booking Request Received — ${reference}`,
    text: `Hi ${cleanName}, we received your booking request (${reference}) for ${serviceNameSnapshot} on ${preferred_date}.`,
  });

  res.status(201).json({
    reference,
    service_name: serviceNameSnapshot,
    package_name: packageNameSnapshot,
    preferred_date: String(preferred_date).trim(),
    status: 'New',
    notifications,
  });
});

// ==============================================================================
// AUTH ROUTES
// ==============================================================================
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const user = db.prepare('SELECT * FROM admin_users WHERE lower(email) = ?').get(String(email).trim().toLowerCase());
  if (!user || !verifyPassword(String(password), user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  db.prepare('INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
    token,
    user.id,
    expiresAt,
    now
  );
  setSessionCookie(res, token);
  res.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role } });
});

app.post('/api/auth/logout', (req, res) => {
  const user = getSessionUser(req);
  if (user?.token) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(user.token);
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: 'Not authenticated.' });
  res.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role } });
});

app.post('/api/admin/account/password', requireAdmin, (req, res) => {
  const { current_password, new_password, name, email } = req.body || {};
  const user = db.prepare('SELECT * FROM admin_users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'Account not found.' });
  if (!current_password || !verifyPassword(String(current_password), user.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  const now = new Date().toISOString();
  const nextEmail = email ? String(email).trim().toLowerCase() : user.email;
  const nextName = name ? String(name).trim() : user.name;
  const nextHash = new_password ? hashPassword(String(new_password)) : user.password_hash;
  if (new_password && String(new_password).length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  }
  try {
    db.prepare('UPDATE admin_users SET email = ?, name = ?, password_hash = ?, updated_at = ? WHERE id = ?').run(
      nextEmail,
      nextName,
      nextHash,
      now,
      user.id
    );
    res.json({ ok: true, user: { id: user.id, email: nextEmail, name: nextName, role: user.role } });
  } catch (err) {
    res.status(400).json({ error: `Could not update account: ${err.message}` });
  }
});

// ==============================================================================
// ADMIN FILE UPLOAD ROUTE
// ==============================================================================
app.post('/api/admin/upload', requireAdmin, (req, res) => {
  upload.array('files', 20)(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'File upload failed.' });
    }
    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length === 0) {
      return res.status(400).json({ error: 'No files received.' });
    }
    const uploaded = files.map((f) => ({
      url: `/uploads/${f.filename}`,
      filename: f.filename,
      original_name: f.originalname,
      mime_type: f.mimetype,
      size: f.size,
    }));
    res.status(201).json({ files: uploaded });
  });
});

// ==============================================================================
// ADMIN OVERVIEW & ANALYTICS
// ==============================================================================
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const photos = db.prepare("SELECT COUNT(*) as c FROM media_items WHERE type='photo'").get().c;
  const publishedPhotos = db.prepare("SELECT COUNT(*) as c FROM media_items WHERE type='photo' AND status='published'").get().c;
  const videos = db.prepare("SELECT COUNT(*) as c FROM media_items WHERE type='video'").get().c;
  const publishedVideos = db.prepare("SELECT COUNT(*) as c FROM media_items WHERE type='video' AND status='published'").get().c;
  const categories = db.prepare('SELECT COUNT(*) as c FROM categories').get().c;
  const reels = db.prepare('SELECT COUNT(*) as c FROM reels').get().c;
  const customers = db.prepare('SELECT COUNT(*) as c FROM customers').get().c;
  const services = db.prepare('SELECT COUNT(*) as c FROM services').get().c;
  const quotations = db.prepare('SELECT COUNT(*) as c FROM quotations').get().c;

  const statusRows = db.prepare('SELECT status, COUNT(*) as c FROM bookings GROUP BY status').all();
  const bookingCounts = { New: 0, Contacted: 0, Confirmed: 0, Completed: 0, Cancelled: 0, total: 0 };
  statusRows.forEach((r) => {
    if (r.status in bookingCounts) bookingCounts[r.status] = Number(r.c);
    bookingCounts.total += Number(r.c);
  });

  // Recorded revenue ONLY from actual booking_payments entries
  const revenueRow = db.prepare('SELECT COALESCE(SUM(amount), 0) as total FROM booking_payments').get();
  const recentBookings = db.prepare('SELECT * FROM bookings ORDER BY created_at DESC LIMIT 6').all();
  const popularServices = db
    .prepare(
      `SELECT service_name_snapshot as name, COUNT(*) as count
       FROM bookings GROUP BY service_name_snapshot ORDER BY count DESC LIMIT 5`
    )
    .all();
  const topReels = db
    .prepare(
      `SELECT r.*, c.name AS category_name FROM reels r
       LEFT JOIN categories c ON c.id = r.category_id
       ORDER BY COALESCE(r.views, -1) DESC, r.created_at DESC LIMIT 5`
    )
    .all()
    .map(formatReel);

  res.json({
    counts: {
      photos: Number(photos),
      published_photos: Number(publishedPhotos),
      videos: Number(videos),
      published_videos: Number(publishedVideos),
      categories: Number(categories),
      reels: Number(reels),
      customers: Number(customers),
      services: Number(services),
      quotations: Number(quotations),
    },
    booking_counts: bookingCounts,
    recorded_revenue: Number(revenueRow.total || 0),
    recent_bookings: recentBookings,
    popular_services: popularServices.map((r) => ({ name: r.name, count: Number(r.count) })),
    top_reels: topReels,
    integrations: getIntegrationsStatus(),
    generated_at: new Date().toISOString(),
  });
});

app.get('/api/admin/analytics', requireAdmin, (req, res) => {
  const granularity = req.query.granularity === 'daily' ? 'daily' : 'monthly';
  const range = String(req.query.range || '90d');
  const daysMap = { '7d': 7, '30d': 30, '90d': 90, '365d': 365, all: 3650 };
  const days = daysMap[range] || 90;
  const sinceIso = new Date(Date.now() - days * 86400000).toISOString();

  const allStatuses = ['New', 'Contacted', 'Confirmed', 'Completed', 'Cancelled'];
  const statusRows = db
    .prepare('SELECT status, COUNT(*) as c FROM bookings WHERE created_at >= ? GROUP BY status')
    .all(sinceIso);
  const statusMap = new Map(statusRows.map((r) => [r.status, Number(r.c)]));
  const bookingsByStatus = allStatuses.map((s) => ({ status: s, count: statusMap.get(s) || 0 }));

  const sliceLen = granularity === 'daily' ? 10 : 7; // YYYY-MM-DD or YYYY-MM
  const bookingRows = db
    .prepare('SELECT created_at, status FROM bookings WHERE created_at >= ? ORDER BY created_at ASC')
    .all(sinceIso);
  const paymentRows = db
    .prepare('SELECT paid_at, amount FROM booking_payments WHERE paid_at >= ? ORDER BY paid_at ASC')
    .all(sinceIso);

  const periodMap = new Map();
  bookingRows.forEach((b) => {
    const key = String(b.created_at).slice(0, sliceLen);
    if (!periodMap.has(key)) periodMap.set(key, { period: key, bookings: 0, confirmed: 0, revenue: 0 });
    const entry = periodMap.get(key);
    entry.bookings += 1;
    if (b.status === 'Confirmed' || b.status === 'Completed') entry.confirmed += 1;
  });
  paymentRows.forEach((p) => {
    const key = String(p.paid_at).slice(0, sliceLen);
    if (!periodMap.has(key)) periodMap.set(key, { period: key, bookings: 0, confirmed: 0, revenue: 0 });
    periodMap.get(key).revenue += Number(p.amount || 0);
  });
  const bookingsOverTime = Array.from(periodMap.values()).sort((a, b) => a.period.localeCompare(b.period));

  const popularServices = db
    .prepare(
      `SELECT b.service_name_snapshot as name,
              COUNT(DISTINCT b.id) as bookings,
              COALESCE(SUM(p.amount), 0) as revenue
       FROM bookings b
       LEFT JOIN booking_payments p ON p.booking_id = b.id
       WHERE b.created_at >= ?
       GROUP BY b.service_name_snapshot
       ORDER BY bookings DESC`
    )
    .all(sinceIso)
    .map((r) => ({ name: r.name, bookings: Number(r.bookings), revenue: Number(r.revenue) }));

  const categoryBreakdown = db
    .prepare(
      `SELECT COALESCE(c.name, 'Uncategorised') as name,
              SUM(CASE WHEN m.type = 'photo' THEN 1 ELSE 0 END) as photos,
              SUM(CASE WHEN m.type = 'video' THEN 1 ELSE 0 END) as videos,
              COUNT(m.id) as total
       FROM categories c
       LEFT JOIN media_items m ON m.category_id = c.id
       GROUP BY c.id
       ORDER BY total DESC, c.sort_order ASC`
    )
    .all()
    .map((r) => ({ name: r.name, photos: Number(r.photos), videos: Number(r.videos), total: Number(r.total) }));

  const uncat = db
    .prepare(
      `SELECT SUM(CASE WHEN type = 'photo' THEN 1 ELSE 0 END) as photos,
              SUM(CASE WHEN type = 'video' THEN 1 ELSE 0 END) as videos,
              COUNT(*) as total
       FROM media_items WHERE category_id IS NULL`
    )
    .get();
  if (Number(uncat.total) > 0) {
    categoryBreakdown.push({
      name: 'Uncategorised',
      photos: Number(uncat.photos || 0),
      videos: Number(uncat.videos || 0),
      total: Number(uncat.total || 0),
    });
  }

  const totalCustomers = Number(db.prepare('SELECT COUNT(*) as c FROM customers').get().c);
  const repeatCustomers = Number(
    db.prepare('SELECT COUNT(*) as c FROM (SELECT customer_id FROM bookings WHERE customer_id IS NOT NULL GROUP BY customer_id HAVING COUNT(*) > 1)').get().c
  );
  const newCustomers = Number(db.prepare('SELECT COUNT(*) as c FROM customers WHERE created_at >= ?').get(sinceIso).c);

  const revenueSummary = db
    .prepare('SELECT COALESCE(SUM(amount), 0) as total, COUNT(*) as cnt FROM booking_payments WHERE paid_at >= ?')
    .get(sinceIso);

  const reelRows = db
    .prepare(
      `SELECT r.*, c.name AS category_name FROM reels r
       LEFT JOIN categories c ON c.id = r.category_id
       ORDER BY COALESCE(r.views, -1) DESC, r.created_at DESC`
    )
    .all()
    .map(formatReel);

  const integrations = getIntegrationsStatus();
  const hasMetaApi = integrations.find((i) => i.provider === 'meta_instagram')?.connected || false;

  res.json({
    range,
    granularity,
    bookings_by_status: bookingsByStatus,
    bookings_over_time: bookingsOverTime,
    popular_services: popularServices,
    category_breakdown: categoryBreakdown,
    customer_summary: {
      total_customers: totalCustomers,
      repeat_customers: repeatCustomers,
      new_this_period: newCustomers,
    },
    revenue_summary: {
      recorded_paid_revenue: Number(revenueSummary.total || 0),
      payment_entries_count: Number(revenueSummary.cnt || 0),
    },
    reel_metrics: {
      has_meta_api: hasMetaApi,
      api_reels_count: reelRows.filter((r) => r.metric_source === 'meta_api').length,
      manual_reels_count: reelRows.filter((r) => r.metric_source === 'manual').length,
      reels_without_metrics: reelRows.filter((r) => r.metric_source === 'none').length,
      items: reelRows,
    },
    last_updated: new Date().toISOString(),
  });
});

// ==============================================================================
// ADMIN BRANDING & TESTIMONIALS
// ==============================================================================
const BRANDING_FIELDS = [
  'brand_name',
  'creator_name',
  'tagline',
  'description',
  'logo_url',
  'logo_height_px',
  'logo_fit',
  'favicon_url',
  'primary_color',
  'secondary_color',
  'accent_color',
  'hero_title',
  'hero_subtitle',
  'hero_image_url',
  'about_photo_url',
  'about_intro',
  'about_approach',
  'about_workflow',
  'email',
  'phone',
  'whatsapp_number',
  'location',
  'instagram_url',
  'youtube_url',
  'twitter_url',
  'facebook_url',
  'currency_symbol',
];

app.get('/api/admin/branding', requireAdmin, (_req, res) => {
  const row = db.prepare('SELECT * FROM site_branding WHERE id = 1').get();
  res.json(formatBranding(row, true));
});

app.put('/api/admin/branding', requireAdmin, (req, res) => {
  const { action = 'publish', data = {} } = req.body || {};
  const now = new Date().toISOString();
  const current = db.prepare('SELECT * FROM site_branding WHERE id = 1').get();
  if (!current) return res.status(404).json({ error: 'Branding record missing.' });

  const clean = {};
  BRANDING_FIELDS.forEach((f) => {
    if (f in data) {
      clean[f] = f === 'logo_height_px' ? Math.min(96, Math.max(20, Number(data[f] || 36))) : data[f];
    }
  });

  if (action === 'draft') {
    const mergedDraft = { ...formatBranding(current, false), ...clean };
    db.prepare('UPDATE site_branding SET draft_json = ?, updated_at = ? WHERE id = 1').run(
      JSON.stringify(mergedDraft),
      now
    );
    const updated = db.prepare('SELECT * FROM site_branding WHERE id = 1').get();
    return res.json(formatBranding(updated, true));
  }

  // Publish immediately
  const sets = Object.keys(clean).map((k) => `${k} = ?`);
  const vals = Object.values(clean);
  sets.push('draft_json = NULL', 'is_published = 1', 'updated_at = ?', 'published_at = ?');
  vals.push(now, now);
  db.prepare(`UPDATE site_branding SET ${sets.join(', ')} WHERE id = 1`).run(...vals);
  const updated = db.prepare('SELECT * FROM site_branding WHERE id = 1').get();
  res.json(formatBranding(updated, true));
});

app.get('/api/admin/testimonials', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM testimonials ORDER BY sort_order ASC, created_at DESC').all();
  res.json(rows.map((r) => ({ ...r, is_featured: Boolean(r.is_featured) })));
});

app.post('/api/admin/testimonials', requireAdmin, (req, res) => {
  const { client_name, client_role, quote, rating, is_featured, status } = req.body || {};
  if (!client_name || !quote) return res.status(400).json({ error: 'Client name and quote are required.' });
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM testimonials').get().m;
  db.prepare(
    `INSERT INTO testimonials (id, client_name, client_role, quote, rating, is_featured, status, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    String(client_name).trim(),
    String(client_role || '').trim(),
    String(quote).trim(),
    Math.min(5, Math.max(1, Number(rating || 5))),
    is_featured ? 1 : 0,
    status === 'draft' ? 'draft' : 'published',
    Number(maxOrder) + 1,
    now
  );
  const created = db.prepare('SELECT * FROM testimonials WHERE id = ?').get(id);
  res.status(201).json({ ...created, is_featured: Boolean(created.is_featured) });
});

app.put('/api/admin/testimonials/:id', requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM testimonials WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Testimonial not found.' });
  const b = req.body || {};
  db.prepare(
    `UPDATE testimonials SET client_name=?, client_role=?, quote=?, rating=?, is_featured=?, status=? WHERE id=?`
  ).run(
    b.client_name ?? existing.client_name,
    b.client_role ?? existing.client_role,
    b.quote ?? existing.quote,
    Math.min(5, Math.max(1, Number(b.rating ?? existing.rating))),
    b.is_featured !== undefined ? (b.is_featured ? 1 : 0) : existing.is_featured,
    b.status === 'draft' ? 'draft' : b.status === 'published' ? 'published' : existing.status,
    existing.id
  );
  const updated = db.prepare('SELECT * FROM testimonials WHERE id = ?').get(existing.id);
  res.json({ ...updated, is_featured: Boolean(updated.is_featured) });
});

app.delete('/api/admin/testimonials/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM testimonials WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ==============================================================================
// ADMIN CATEGORIES (Safe Delete with Reassignment)
// ==============================================================================
app.get('/api/admin/categories', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT c.*,
              (SELECT COUNT(*) FROM media_items m WHERE m.category_id = c.id) AS media_count
       FROM categories c ORDER BY c.sort_order ASC, c.name ASC`
    )
    .all();
  res.json(rows.map(formatCategory));
});

app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const { name, description, cover_image_url, is_enabled } = req.body || {};
  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ error: 'Category name is required.' });
  }
  const cleanName = String(name).trim();
  const slug = slugify(cleanName);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM categories').get().m;
  try {
    db.prepare(
      `INSERT INTO categories (id, name, slug, description, cover_image_url, is_enabled, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, cleanName, slug, String(description || '').trim(), cover_image_url || null, is_enabled === false ? 0 : 1, Number(maxOrder) + 1, now, now);
    const created = db.prepare('SELECT *, 0 AS media_count FROM categories WHERE id = ?').get(id);
    res.status(201).json(formatCategory(created));
  } catch (err) {
    res.status(400).json({ error: err.message?.includes('UNIQUE') ? 'A category with that name already exists.' : err.message });
  }
});

app.put('/api/admin/categories/reorder', requireAdmin, (req, res) => {
  const { ordered_ids } = req.body || {};
  if (!Array.isArray(ordered_ids)) return res.status(400).json({ error: 'ordered_ids array required.' });
  const stmt = db.prepare('UPDATE categories SET sort_order = ?, updated_at = ? WHERE id = ?');
  const now = new Date().toISOString();
  ordered_ids.forEach((id, idx) => stmt.run(idx, now, String(id)));
  res.json({ ok: true });
});

app.put('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Category not found.' });
  const b = req.body || {};
  const nextName = b.name !== undefined ? String(b.name).trim() : existing.name;
  if (!nextName) return res.status(400).json({ error: 'Category name cannot be empty.' });
  const now = new Date().toISOString();
  try {
    db.prepare(
      `UPDATE categories SET name=?, slug=?, description=?, cover_image_url=?, is_enabled=?, updated_at=? WHERE id=?`
    ).run(
      nextName,
      slugify(nextName),
      b.description !== undefined ? String(b.description).trim() : existing.description,
      b.cover_image_url !== undefined ? b.cover_image_url : existing.cover_image_url,
      b.is_enabled !== undefined ? (b.is_enabled ? 1 : 0) : existing.is_enabled,
      now,
      existing.id
    );
    const updated = db
      .prepare('SELECT c.*, (SELECT COUNT(*) FROM media_items m WHERE m.category_id = c.id) AS media_count FROM categories c WHERE c.id = ?')
      .get(existing.id);
    res.json(formatCategory(updated));
  } catch (err) {
    res.status(400).json({ error: err.message?.includes('UNIQUE') ? 'A category with that name already exists.' : err.message });
  }
});

app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Category not found.' });
  const count = Number(db.prepare('SELECT COUNT(*) as c FROM media_items WHERE category_id = ?').get(existing.id).c);
  const { resolution, target_category_id } = req.body || req.query || {};

  if (count > 0 && !resolution) {
    return res.status(409).json({
      error: `This category contains ${count} media item(s). Choose to move them to another category or leave them uncategorised.`,
      requires_resolution: true,
      media_count: count,
    });
  }

  const now = new Date().toISOString();
  if (count > 0) {
    if (resolution === 'move') {
      if (!target_category_id || target_category_id === existing.id) {
        return res.status(400).json({ error: 'Select a valid target category to move media into.' });
      }
      const target = db.prepare('SELECT id FROM categories WHERE id = ?').get(String(target_category_id));
      if (!target) return res.status(400).json({ error: 'Target category not found.' });
      db.prepare('UPDATE media_items SET category_id = ?, updated_at = ? WHERE category_id = ?').run(
        target.id,
        now,
        existing.id
      );
      db.prepare('UPDATE reels SET category_id = ?, updated_at = ? WHERE category_id = ?').run(
        target.id,
        now,
        existing.id
      );
    } else if (resolution === 'uncategorize') {
      db.prepare('UPDATE media_items SET category_id = NULL, updated_at = ? WHERE category_id = ?').run(now, existing.id);
      db.prepare('UPDATE reels SET category_id = NULL, updated_at = ? WHERE category_id = ?').run(now, existing.id);
    } else {
      return res.status(400).json({ error: 'Invalid deletion resolution.' });
    }
  }

  db.prepare('DELETE FROM categories WHERE id = ?').run(existing.id);
  res.json({ ok: true, reassigned: count });
});

// ==============================================================================
// ADMIN MEDIA (Photos & Videos)
// ==============================================================================
app.get('/api/admin/media', requireAdmin, (req, res) => {
  const { type, status, category_id, search } = req.query;
  const where = ['1=1'];
  const params = [];
  if (type === 'photo' || type === 'video') {
    where.push('m.type = ?');
    params.push(type);
  }
  if (status === 'draft' || status === 'published') {
    where.push('m.status = ?');
    params.push(status);
  }
  if (category_id === 'uncategorized') {
    where.push('m.category_id IS NULL');
  } else if (category_id && category_id !== 'all') {
    where.push('m.category_id = ?');
    params.push(String(category_id));
  }
  if (search && String(search).trim()) {
    where.push('(m.title LIKE ? OR m.subject_name LIKE ? OR m.location LIKE ?)');
    const q = `%${String(search).trim()}%`;
    params.push(q, q, q);
  }
  const rows = db
    .prepare(
      `SELECT m.*, c.name AS category_name
       FROM media_items m LEFT JOIN categories c ON c.id = m.category_id
       WHERE ${where.join(' AND ')}
       ORDER BY m.sort_order ASC, m.created_at DESC`
    )
    .all(...params);
  res.json(rows.map(formatMedia));
});

app.post('/api/admin/media', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.type || !['photo', 'video'].includes(b.type)) return res.status(400).json({ error: 'Media type must be photo or video.' });
  if (!b.title || !String(b.title).trim()) return res.status(400).json({ error: 'Title is required.' });
  if (!b.media_url || !String(b.media_url).trim()) return res.status(400).json({ error: 'Media file URL is required.' });

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM media_items WHERE type = ?').get(b.type).m;
  db.prepare(`
    INSERT INTO media_items (
      id, type, title, subject_name, category_id, description, media_url, thumbnail_url,
      aspect_format, shot_date, location, is_featured, status, sort_order, file_size, mime_type, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    b.type,
    String(b.title).trim(),
    String(b.subject_name || '').trim(),
    b.category_id || null,
    String(b.description || '').trim(),
    String(b.media_url).trim(),
    b.thumbnail_url || (b.type === 'photo' ? String(b.media_url).trim() : null),
    ['landscape', 'portrait', 'square', 'vertical'].includes(b.aspect_format) ? b.aspect_format : 'landscape',
    b.shot_date || null,
    String(b.location || '').trim(),
    b.is_featured ? 1 : 0,
    b.status === 'published' ? 'published' : 'draft',
    Number(maxOrder) + 1,
    Number(b.file_size || 0),
    String(b.mime_type || 'application/octet-stream'),
    now,
    now
  );
  const created = db
    .prepare('SELECT m.*, c.name AS category_name FROM media_items m LEFT JOIN categories c ON c.id = m.category_id WHERE m.id = ?')
    .get(id);
  res.status(201).json(formatMedia(created));
});

app.put('/api/admin/media/reorder', requireAdmin, (req, res) => {
  const { ordered_ids } = req.body || {};
  if (!Array.isArray(ordered_ids)) return res.status(400).json({ error: 'ordered_ids array required.' });
  const stmt = db.prepare('UPDATE media_items SET sort_order = ?, updated_at = ? WHERE id = ?');
  const now = new Date().toISOString();
  ordered_ids.forEach((id, idx) => stmt.run(idx, now, String(id)));
  res.json({ ok: true });
});

app.put('/api/admin/media/:id', requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM media_items WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Media item not found.' });
  const b = req.body || {};
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE media_items SET
      title=?, subject_name=?, category_id=?, description=?, media_url=?, thumbnail_url=?,
      aspect_format=?, shot_date=?, location=?, is_featured=?, status=?, file_size=?, mime_type=?, updated_at=?
    WHERE id=?
  `).run(
    b.title !== undefined ? String(b.title).trim() : existing.title,
    b.subject_name !== undefined ? String(b.subject_name).trim() : existing.subject_name,
    b.category_id !== undefined ? b.category_id || null : existing.category_id,
    b.description !== undefined ? String(b.description).trim() : existing.description,
    b.media_url !== undefined ? String(b.media_url).trim() : existing.media_url,
    b.thumbnail_url !== undefined ? b.thumbnail_url : existing.thumbnail_url,
    b.aspect_format !== undefined ? b.aspect_format : existing.aspect_format,
    b.shot_date !== undefined ? b.shot_date || null : existing.shot_date,
    b.location !== undefined ? String(b.location).trim() : existing.location,
    b.is_featured !== undefined ? (b.is_featured ? 1 : 0) : existing.is_featured,
    b.status === 'published' ? 'published' : b.status === 'draft' ? 'draft' : existing.status,
    b.file_size !== undefined ? Number(b.file_size) : existing.file_size,
    b.mime_type !== undefined ? String(b.mime_type) : existing.mime_type,
    now,
    existing.id
  );
  const updated = db
    .prepare('SELECT m.*, c.name AS category_name FROM media_items m LEFT JOIN categories c ON c.id = m.category_id WHERE m.id = ?')
    .get(existing.id);
  res.json(formatMedia(updated));
});

app.delete('/api/admin/media/:id', requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM media_items WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Media item not found.' });
  db.prepare('DELETE FROM media_items WHERE id = ?').run(existing.id);

  const isUrlStillUsed = (url) => {
    if (!url) return true;
    const refMedia = db
      .prepare('SELECT COUNT(*) as c FROM media_items WHERE media_url = ? OR thumbnail_url = ?')
      .get(url, url).c;
    const refBrand = db
      .prepare(
        'SELECT COUNT(*) as c FROM site_branding WHERE logo_url = ? OR favicon_url = ? OR hero_image_url = ? OR about_photo_url = ?'
      )
      .get(url, url, url, url).c;
    return Number(refMedia) > 0 || Number(refBrand) > 0;
  };

  if (!isUrlStillUsed(existing.media_url)) {
    safeUnlinkUpload(existing.media_url);
  }
  if (
    existing.thumbnail_url &&
    existing.thumbnail_url !== existing.media_url &&
    !isUrlStillUsed(existing.thumbnail_url)
  ) {
    safeUnlinkUpload(existing.thumbnail_url);
  }
  res.json({ ok: true });
});

// ==============================================================================
// ADMIN REELS
// ==============================================================================
app.get('/api/admin/reels', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT r.*, c.name AS category_name FROM reels r
       LEFT JOIN categories c ON c.id = r.category_id
       ORDER BY r.sort_order ASC, r.created_at DESC`
    )
    .all();
  res.json(rows.map(formatReel));
});

app.post('/api/admin/reels', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.title || !String(b.title).trim()) return res.status(400).json({ error: 'Reel title is required.' });
  if (!b.instagram_url || !/^https?:\/\//i.test(String(b.instagram_url).trim())) {
    return res.status(400).json({ error: 'A valid Instagram Reel URL (https://...) is required.' });
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM reels').get().m;
  const hasAnyMetric =
    b.views !== undefined && b.views !== '' && b.views !== null ||
    b.likes !== undefined && b.likes !== '' && b.likes !== null ||
    b.comments !== undefined && b.comments !== '' && b.comments !== null ||
    b.reach !== undefined && b.reach !== '' && b.reach !== null;
  const metricSource = hasAnyMetric ? (b.metric_source === 'meta_api' ? 'meta_api' : 'manual') : 'none';
  const toOptInt = (v) => (v === '' || v === null || v === undefined ? null : Math.max(0, Number(v)));
  const toOptFloat = (v) => (v === '' || v === null || v === undefined ? null : Math.max(0, Number(v)));

  db.prepare(`
    INSERT INTO reels (
      id, title, description, instagram_url, thumbnail_url, category_id,
      is_featured, status, sort_order, metric_source, views, likes, comments, reach, engagement_rate,
      metrics_updated_at, posted_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    String(b.title).trim(),
    String(b.description || '').trim(),
    String(b.instagram_url).trim(),
    b.thumbnail_url || null,
    b.category_id || null,
    b.is_featured ? 1 : 0,
    b.status === 'published' ? 'published' : 'draft',
    Number(maxOrder) + 1,
    metricSource,
    toOptInt(b.views),
    toOptInt(b.likes),
    toOptInt(b.comments),
    toOptInt(b.reach),
    toOptFloat(b.engagement_rate),
    hasAnyMetric ? now : null,
    b.posted_at || null,
    now,
    now
  );
  const created = db
    .prepare('SELECT r.*, c.name AS category_name FROM reels r LEFT JOIN categories c ON c.id = r.category_id WHERE r.id = ?')
    .get(id);
  res.status(201).json(formatReel(created));
});

app.put('/api/admin/reels/reorder', requireAdmin, (req, res) => {
  const { ordered_ids } = req.body || {};
  if (!Array.isArray(ordered_ids)) return res.status(400).json({ error: 'ordered_ids required.' });
  const stmt = db.prepare('UPDATE reels SET sort_order = ?, updated_at = ? WHERE id = ?');
  const now = new Date().toISOString();
  ordered_ids.forEach((id, idx) => stmt.run(idx, now, String(id)));
  res.json({ ok: true });
});

app.put('/api/admin/reels/:id', requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM reels WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Reel not found.' });
  const b = req.body || {};
  const now = new Date().toISOString();
  const toOptInt = (v, fallback) => (v === undefined ? fallback : v === '' || v === null ? null : Math.max(0, Number(v)));
  const toOptFloat = (v, fallback) => (v === undefined ? fallback : v === '' || v === null ? null : Math.max(0, Number(v)));
  const views = toOptInt(b.views, existing.views);
  const likes = toOptInt(b.likes, existing.likes);
  const comments = toOptInt(b.comments, existing.comments);
  const reach = toOptInt(b.reach, existing.reach);
  const engagementRate = toOptFloat(b.engagement_rate, existing.engagement_rate);
  const hasAnyMetric = views !== null || likes !== null || comments !== null || reach !== null || engagementRate !== null;
  const metricsChanged =
    b.views !== undefined || b.likes !== undefined || b.comments !== undefined || b.reach !== undefined || b.engagement_rate !== undefined;
  const metricSource = hasAnyMetric ? (existing.metric_source === 'meta_api' && !metricsChanged ? 'meta_api' : 'manual') : 'none';

  db.prepare(`
    UPDATE reels SET
      title=?, description=?, instagram_url=?, thumbnail_url=?, category_id=?,
      is_featured=?, status=?, metric_source=?, views=?, likes=?, comments=?, reach=?, engagement_rate=?,
      metrics_updated_at=?, posted_at=?, updated_at=?
    WHERE id=?
  `).run(
    b.title !== undefined ? String(b.title).trim() : existing.title,
    b.description !== undefined ? String(b.description).trim() : existing.description,
    b.instagram_url !== undefined ? String(b.instagram_url).trim() : existing.instagram_url,
    b.thumbnail_url !== undefined ? b.thumbnail_url : existing.thumbnail_url,
    b.category_id !== undefined ? b.category_id || null : existing.category_id,
    b.is_featured !== undefined ? (b.is_featured ? 1 : 0) : existing.is_featured,
    b.status === 'published' ? 'published' : b.status === 'draft' ? 'draft' : existing.status,
    metricSource,
    views,
    likes,
    comments,
    reach,
    engagementRate,
    metricsChanged ? (hasAnyMetric ? now : null) : existing.metrics_updated_at,
    b.posted_at !== undefined ? b.posted_at || null : existing.posted_at,
    now,
    existing.id
  );
  const updated = db
    .prepare('SELECT r.*, c.name AS category_name FROM reels r LEFT JOIN categories c ON c.id = r.category_id WHERE r.id = ?')
    .get(existing.id);
  res.json(formatReel(updated));
});

app.delete('/api/admin/reels/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM reels WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ==============================================================================
// ADMIN SERVICES & PACKAGES
// ==============================================================================
app.get('/api/admin/services', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM services ORDER BY sort_order ASC, created_at ASC').all();
  res.json(rows.map(formatService));
});

app.post('/api/admin/services', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.name || !String(b.name).trim()) return res.status(400).json({ error: 'Service name is required.' });
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const baseSlug = slugify(b.name);
  const slugExists = db.prepare('SELECT id FROM services WHERE slug = ?').get(baseSlug);
  const slug = slugExists ? `${baseSlug}-${crypto.randomBytes(2).toString('hex')}` : baseSlug;
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM services').get().m;
  const packages = Array.isArray(b.packages) ? b.packages : [];

  db.prepare(`
    INSERT INTO services (
      id, name, slug, description, cover_image_url, base_price, discount_percent,
      show_price, is_available, status, sort_order, packages_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    String(b.name).trim(),
    slug,
    String(b.description || '').trim(),
    b.cover_image_url || null,
    b.base_price !== '' && b.base_price !== null && b.base_price !== undefined ? Number(b.base_price) : null,
    Math.min(100, Math.max(0, Number(b.discount_percent || 0))),
    b.show_price ? 1 : 0,
    b.is_available === false ? 0 : 1,
    b.status === 'draft' ? 'draft' : 'published',
    Number(maxOrder) + 1,
    JSON.stringify(packages),
    now,
    now
  );
  const created = db.prepare('SELECT * FROM services WHERE id = ?').get(id);
  res.status(201).json(formatService(created));
});

app.put('/api/admin/services/reorder', requireAdmin, (req, res) => {
  const { ordered_ids } = req.body || {};
  if (!Array.isArray(ordered_ids)) return res.status(400).json({ error: 'ordered_ids required.' });
  const stmt = db.prepare('UPDATE services SET sort_order = ?, updated_at = ? WHERE id = ?');
  const now = new Date().toISOString();
  ordered_ids.forEach((id, idx) => stmt.run(idx, now, String(id)));
  res.json({ ok: true });
});

app.put('/api/admin/services/:id', requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM services WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Service not found.' });
  const b = req.body || {};
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE services SET
      name=?, description=?, cover_image_url=?, base_price=?, discount_percent=?,
      show_price=?, is_available=?, status=?, packages_json=?, updated_at=?
    WHERE id=?
  `).run(
    b.name !== undefined ? String(b.name).trim() : existing.name,
    b.description !== undefined ? String(b.description).trim() : existing.description,
    b.cover_image_url !== undefined ? b.cover_image_url : existing.cover_image_url,
    b.base_price !== undefined ? (b.base_price === '' || b.base_price === null ? null : Number(b.base_price)) : existing.base_price,
    b.discount_percent !== undefined ? Math.min(100, Math.max(0, Number(b.discount_percent || 0))) : existing.discount_percent,
    b.show_price !== undefined ? (b.show_price ? 1 : 0) : existing.show_price,
    b.is_available !== undefined ? (b.is_available ? 1 : 0) : existing.is_available,
    b.status === 'draft' ? 'draft' : b.status === 'published' ? 'published' : existing.status,
    b.packages !== undefined ? JSON.stringify(b.packages) : existing.packages_json,
    now,
    existing.id
  );
  const updated = db.prepare('SELECT * FROM services WHERE id = ?').get(existing.id);
  res.json(formatService(updated));
});

app.delete('/api/admin/services/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM services WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ==============================================================================
// ADMIN BOOKINGS, HISTORY & PAYMENTS
// ==============================================================================
app.get('/api/admin/bookings', requireAdmin, (req, res) => {
  const { status, search } = req.query;
  const where = ['1=1'];
  const params = [];
  if (status && status !== 'all') {
    where.push('status = ?');
    params.push(String(status));
  }
  if (search && String(search).trim()) {
    where.push('(reference LIKE ? OR customer_name LIKE ? OR email LIKE ? OR phone LIKE ? OR event_name LIKE ? OR location LIKE ?)');
    const q = `%${String(search).trim()}%`;
    params.push(q, q, q, q, q, q);
  }
  const rows = db.prepare(`SELECT * FROM bookings WHERE ${where.join(' AND ')} ORDER BY created_at DESC`).all(...params);
  res.json(rows);
});

app.get('/api/admin/bookings/:id', requireAdmin, (req, res) => {
  const row = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Booking not found.' });
  const history = db.prepare('SELECT * FROM booking_history WHERE booking_id = ? ORDER BY created_at DESC').all(row.id);
  const payments = db.prepare('SELECT * FROM booking_payments WHERE booking_id = ? ORDER BY paid_at DESC').all(row.id);
  res.json({ ...row, history, payments });
});

app.put('/api/admin/bookings/:id', requireAdmin, async (req, res) => {
  const existing = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Booking not found.' });
  const b = req.body || {};
  const now = new Date().toISOString();
  const validStatuses = ['New', 'Contacted', 'Confirmed', 'Completed', 'Cancelled'];
  const nextStatus = b.status && validStatuses.includes(b.status) ? b.status : existing.status;
  const nextDate = b.preferred_date !== undefined ? String(b.preferred_date).trim() : existing.preferred_date;
  const nextPrice =
    b.agreed_price_snapshot !== undefined
      ? b.agreed_price_snapshot === '' || b.agreed_price_snapshot === null
        ? null
        : Number(b.agreed_price_snapshot)
      : existing.agreed_price_snapshot;

  db.prepare(`
    UPDATE bookings SET
      status=?, preferred_date=?, location=?, event_name=?, description=?,
      special_requirements=?, private_notes=?, agreed_price_snapshot=?, updated_at=?
    WHERE id=?
  `).run(
    nextStatus,
    nextDate,
    b.location !== undefined ? String(b.location).trim() : existing.location,
    b.event_name !== undefined ? String(b.event_name).trim() : existing.event_name,
    b.description !== undefined ? String(b.description).trim() : existing.description,
    b.special_requirements !== undefined ? String(b.special_requirements).trim() : existing.special_requirements,
    b.private_notes !== undefined ? String(b.private_notes) : existing.private_notes,
    nextPrice,
    now,
    existing.id
  );

  if (nextStatus !== existing.status || nextDate !== existing.preferred_date) {
    const note =
      b.history_note ||
      (nextDate !== existing.preferred_date
        ? `Rescheduled from ${existing.preferred_date} to ${nextDate}`
        : `Status updated to ${nextStatus}`);
    db.prepare(
      `INSERT INTO booking_history (id, booking_id, old_status, new_status, note, changed_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(crypto.randomUUID(), existing.id, existing.status, nextStatus, note, req.user.email, now);

    await dispatchNotificationHook('booking_updated', {
      reference: existing.reference,
      to_email: existing.email,
      subject: `Booking Update (${existing.reference}) — ${nextStatus}`,
      text: `Your booking ${existing.reference} status is now ${nextStatus}. Date: ${nextDate}.`,
    });
  }

  const updated = db.prepare('SELECT * FROM bookings WHERE id = ?').get(existing.id);
  const history = db.prepare('SELECT * FROM booking_history WHERE booking_id = ? ORDER BY created_at DESC').all(existing.id);
  const payments = db.prepare('SELECT * FROM booking_payments WHERE booking_id = ? ORDER BY paid_at DESC').all(existing.id);
  res.json({ ...updated, history, payments });
});

app.post('/api/admin/bookings/:id/payments', requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Booking not found.' });
  const { amount, method, reference_note, paid_at } = req.body || {};
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return res.status(400).json({ error: 'Enter a positive payment amount.' });
  }
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO booking_payments (id, booking_id, amount, method, reference_note, paid_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    existing.id,
    numericAmount,
    String(method || 'UPI / Bank Transfer').trim(),
    String(reference_note || '').trim(),
    paid_at || now,
    now
  );

  const totalPaid = Number(
    db.prepare('SELECT COALESCE(SUM(amount), 0) as t FROM booking_payments WHERE booking_id = ?').get(existing.id).t
  );
  const agreed = existing.agreed_price_snapshot !== null ? Number(existing.agreed_price_snapshot) : null;
  const paymentStatus = agreed !== null && totalPaid >= agreed ? 'paid' : totalPaid > 0 ? 'partial' : 'unpaid';

  db.prepare('UPDATE bookings SET paid_amount = ?, payment_status = ?, updated_at = ? WHERE id = ?').run(
    totalPaid,
    paymentStatus,
    now,
    existing.id
  );
  db.prepare(
    `INSERT INTO booking_history (id, booking_id, old_status, new_status, note, changed_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    existing.id,
    existing.status,
    existing.status,
    `Recorded payment of ${numericAmount} (${String(method || 'UPI / Bank Transfer').trim()})`,
    req.user.email,
    now
  );

  const updated = db.prepare('SELECT * FROM bookings WHERE id = ?').get(existing.id);
  const history = db.prepare('SELECT * FROM booking_history WHERE booking_id = ? ORDER BY created_at DESC').all(existing.id);
  const payments = db.prepare('SELECT * FROM booking_payments WHERE booking_id = ? ORDER BY paid_at DESC').all(existing.id);
  res.status(201).json({ ...updated, history, payments });
});

app.delete('/api/admin/bookings/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM bookings WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ==============================================================================
// ADMIN CUSTOMERS
// ==============================================================================
app.get('/api/admin/customers', requireAdmin, (req, res) => {
  const search = req.query.search ? String(req.query.search).trim() : '';
  const where = search ? 'WHERE (c.name LIKE ? OR c.email LIKE ? OR c.phone LIKE ?)' : '';
  const q = `%${search}%`;
  const rows = db
    .prepare(
      `SELECT c.*,
              (SELECT COUNT(*) FROM bookings b WHERE b.customer_id = c.id) AS booking_count,
              (SELECT COALESCE(SUM(b.paid_amount), 0) FROM bookings b WHERE b.customer_id = c.id) AS total_paid
       FROM customers c ${where}
       ORDER BY c.updated_at DESC`
    )
    .all(...(search ? [q, q, q] : []));
  res.json(
    rows.map((r) => ({ ...r, booking_count: Number(r.booking_count || 0), total_paid: Number(r.total_paid || 0) }))
  );
});

app.get('/api/admin/customers/:id', requireAdmin, (req, res) => {
  const row = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Customer not found.' });
  const bookings = db.prepare('SELECT * FROM bookings WHERE customer_id = ? ORDER BY created_at DESC').all(row.id);
  res.json({ ...row, bookings });
});

app.post('/api/admin/customers', requireAdmin, (req, res) => {
  const { name, phone, whatsapp, email, private_notes } = req.body || {};
  if (!name || !String(name).trim()) return res.status(400).json({ error: 'Customer name is required.' });
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO customers (id, name, phone, whatsapp, email, private_notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    String(name).trim(),
    String(phone || '').trim(),
    String(whatsapp || phone || '').trim(),
    String(email || '').trim().toLowerCase(),
    String(private_notes || ''),
    now,
    now
  );
  const created = db.prepare('SELECT *, 0 as booking_count, 0 as total_paid FROM customers WHERE id = ?').get(id);
  res.status(201).json(created);
});

app.put('/api/admin/customers/:id', requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Customer not found.' });
  const b = req.body || {};
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE customers SET name=?, phone=?, whatsapp=?, email=?, private_notes=?, updated_at=? WHERE id=?`
  ).run(
    b.name !== undefined ? String(b.name).trim() : existing.name,
    b.phone !== undefined ? String(b.phone).trim() : existing.phone,
    b.whatsapp !== undefined ? String(b.whatsapp).trim() : existing.whatsapp,
    b.email !== undefined ? String(b.email).trim().toLowerCase() : existing.email,
    b.private_notes !== undefined ? String(b.private_notes) : existing.private_notes,
    now,
    existing.id
  );
  const updated = db.prepare('SELECT * FROM customers WHERE id = ?').get(existing.id);
  res.json(updated);
});

app.delete('/api/admin/customers/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM customers WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ==============================================================================
// ADMIN QUOTATIONS
// ==============================================================================
app.get('/api/admin/quotations', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM quotations ORDER BY created_at DESC').all();
  res.json(rows.map(formatQuotation));
});

function computeTotals(items, discountAmount, additionalCharges) {
  const normalized = (Array.isArray(items) ? items : []).map((it) => {
    const qty = Math.max(0, Number(it.quantity || 1));
    const unit = Math.max(0, Number(it.unit_price || 0));
    return {
      id: it.id || crypto.randomUUID(),
      description: String(it.description || '').trim(),
      quantity: qty,
      unit_price: unit,
      total: Math.round(qty * unit * 100) / 100,
    };
  });
  const subtotal = Math.round(normalized.reduce((acc, i) => acc + i.total, 0) * 100) / 100;
  const discount = Math.max(0, Number(discountAmount || 0));
  const extra = Math.max(0, Number(additionalCharges || 0));
  const totalAmount = Math.max(0, Math.round((subtotal - discount + extra) * 100) / 100);
  return { normalized, subtotal, discount, extra, totalAmount };
}

app.post('/api/admin/quotations', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.customer_name || !String(b.customer_name).trim()) {
    return res.status(400).json({ error: 'Customer name is required.' });
  }
  const { normalized, subtotal, discount, extra, totalAmount } = computeTotals(
    b.items,
    b.discount_amount,
    b.additional_charges
  );
  const id = crypto.randomUUID();
  const quoteNumber = generateQuoteNumber();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO quotations (
      id, quote_number, customer_id, customer_name, customer_email, customer_phone, booking_id,
      items_json, subtotal, discount_amount, additional_charges, total_amount,
      description, terms, valid_until, status, delivery_channel, delivery_status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'none', 'not_sent', ?, ?)
  `).run(
    id,
    quoteNumber,
    b.customer_id || null,
    String(b.customer_name).trim(),
    String(b.customer_email || '').trim(),
    String(b.customer_phone || '').trim(),
    b.booking_id || null,
    JSON.stringify(normalized),
    subtotal,
    discount,
    extra,
    totalAmount,
    String(b.description || '').trim(),
    String(b.terms || '').trim(),
    b.valid_until || null,
    ['draft', 'sent', 'accepted', 'expired'].includes(b.status) ? b.status : 'draft',
    now,
    now
  );
  const created = db.prepare('SELECT * FROM quotations WHERE id = ?').get(id);
  res.status(201).json(formatQuotation(created));
});

app.put('/api/admin/quotations/:id', requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM quotations WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Quotation not found.' });
  const b = req.body || {};
  const existingItems = JSON.parse(existing.items_json || '[]');
  const { normalized, subtotal, discount, extra, totalAmount } = computeTotals(
    b.items !== undefined ? b.items : existingItems,
    b.discount_amount !== undefined ? b.discount_amount : existing.discount_amount,
    b.additional_charges !== undefined ? b.additional_charges : existing.additional_charges
  );
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE quotations SET
      customer_id=?, customer_name=?, customer_email=?, customer_phone=?, booking_id=?,
      items_json=?, subtotal=?, discount_amount=?, additional_charges=?, total_amount=?,
      description=?, terms=?, valid_until=?, status=?, delivery_channel=?, delivery_status=?, updated_at=?
    WHERE id=?
  `).run(
    b.customer_id !== undefined ? b.customer_id || null : existing.customer_id,
    b.customer_name !== undefined ? String(b.customer_name).trim() : existing.customer_name,
    b.customer_email !== undefined ? String(b.customer_email).trim() : existing.customer_email,
    b.customer_phone !== undefined ? String(b.customer_phone).trim() : existing.customer_phone,
    b.booking_id !== undefined ? b.booking_id || null : existing.booking_id,
    JSON.stringify(normalized),
    subtotal,
    discount,
    extra,
    totalAmount,
    b.description !== undefined ? String(b.description).trim() : existing.description,
    b.terms !== undefined ? String(b.terms).trim() : existing.terms,
    b.valid_until !== undefined ? b.valid_until || null : existing.valid_until,
    b.status || existing.status,
    b.delivery_channel || existing.delivery_channel,
    b.delivery_status || existing.delivery_status,
    now,
    existing.id
  );
  const updated = db.prepare('SELECT * FROM quotations WHERE id = ?').get(existing.id);
  res.json(formatQuotation(updated));
});

app.post('/api/admin/quotations/:id/deliver', requireAdmin, async (req, res) => {
  const existing = db.prepare('SELECT * FROM quotations WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Quotation not found.' });
  const channel = req.body?.channel === 'whatsapp' ? 'whatsapp' : 'email';
  const statuses = getIntegrationsStatus();
  const target = statuses.find((s) => s.provider === (channel === 'whatsapp' ? 'whatsapp_cloud' : 'resend_email'));
  const now = new Date().toISOString();

  if (!target?.connected) {
    db.prepare('UPDATE quotations SET delivery_channel=?, delivery_status=?, updated_at=? WHERE id=?').run(
      channel,
      'not_connected',
      now,
      existing.id
    );
    return res.status(400).json({
      error: `${target?.name || channel} is not connected. Missing server env vars: ${(target?.missing_vars || []).join(', ')}. Use PDF download or WhatsApp click-to-chat instead.`,
      delivery_status: 'not_connected',
    });
  }

  const hook = await dispatchNotificationHook('quotation_send', {
    quote_number: existing.quote_number,
    to_email: existing.customer_email,
    subject: `Quotation ${existing.quote_number}`,
    text: `Quotation ${existing.quote_number} total: ${existing.total_amount}.`,
  });
  const deliveryStatus = channel === 'email' ? hook.email.status : 'not_connected';
  db.prepare('UPDATE quotations SET delivery_channel=?, delivery_status=?, updated_at=? WHERE id=?').run(
    channel,
    deliveryStatus,
    now,
    existing.id
  );
  res.json({ ok: deliveryStatus === 'sent', delivery_status: deliveryStatus, detail: hook });
});

app.delete('/api/admin/quotations/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM quotations WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ==============================================================================
// ADMIN INTEGRATIONS & BACKUP EXPORT
// ==============================================================================
app.get('/api/admin/integrations', requireAdmin, (_req, res) => {
  const logs = db.prepare('SELECT * FROM integration_logs ORDER BY created_at DESC LIMIT 20').all();
  res.json({ integrations: getIntegrationsStatus(), logs });
});

app.post('/api/admin/integrations/configure', requireAdmin, (req, res) => {
  const { updates } = req.body || {};
  if (!updates || typeof updates !== 'object') {
    return res.status(400).json({ error: 'updates object required.' });
  }
  saveIntegrationsEnv(updates);
  res.json({ ok: true, integrations: getIntegrationsStatus() });
});

app.post('/api/admin/integrations/:provider/verify', requireAdmin, async (req, res) => {
  const result = await verifyIntegrationLive(req.params.provider);
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO integration_logs (id, provider, event_type, status, message, created_at)
     VALUES (?, ?, 'live_verify', ?, ?, ?)`
  ).run(crypto.randomUUID(), req.params.provider, result.ok ? 'verified' : 'not_connected', result.message, now);
  res.json(result);
});

app.get('/api/admin/export', requireAdmin, (_req, res) => {
  const payload = {
    exported_at: new Date().toISOString(),
    branding: formatBranding(db.prepare('SELECT * FROM site_branding WHERE id = 1').get(), false),
    categories: db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all(),
    media_items: db.prepare('SELECT * FROM media_items ORDER BY sort_order ASC').all(),
    reels: db.prepare('SELECT * FROM reels ORDER BY sort_order ASC').all(),
    services: db.prepare('SELECT * FROM services ORDER BY sort_order ASC').all().map(formatService),
    testimonials: db.prepare('SELECT * FROM testimonials ORDER BY sort_order ASC').all(),
    customers: db.prepare('SELECT * FROM customers ORDER BY created_at DESC').all(),
    bookings: db.prepare('SELECT * FROM bookings ORDER BY created_at DESC').all(),
    quotations: db.prepare('SELECT * FROM quotations ORDER BY created_at DESC').all().map(formatQuotation),
  };
  res.setHeader('Content-Disposition', `attachment; filename="ukg-media-backup-${Date.now()}.json"`);
  res.json(payload);
});

// Serve production frontend build if dist/ exists
const distDir = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('[api error]', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[api] UKG.MEDIA persistent API listening on http://0.0.0.0:${PORT}`);
  console.log(`[api] SQLite DB: ${path.join(DATA_DIR, 'ukg-media.db')} | Uploads: ${UPLOADS_DIR}`);
});
