import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(ROOT_DIR, 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const SEED_ASSETS_DIR = path.join(__dirname, 'seed-assets');
export const DB_PATH = path.join(DATA_DIR, 'ukg-media.db');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

export function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL DEFAULT 'UKG Creator',
      role TEXT NOT NULL DEFAULT 'owner',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES admin_users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS site_branding (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      brand_name TEXT NOT NULL,
      creator_name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      description TEXT NOT NULL,
      logo_url TEXT,
      logo_height_px INTEGER NOT NULL DEFAULT 36,
      logo_fit TEXT NOT NULL DEFAULT 'contain',
      favicon_url TEXT,
      primary_color TEXT NOT NULL DEFAULT '#070708',
      secondary_color TEXT NOT NULL DEFAULT '#141418',
      accent_color TEXT NOT NULL DEFAULT '#d49b3e',
      hero_title TEXT NOT NULL,
      hero_subtitle TEXT NOT NULL,
      hero_image_url TEXT,
      about_photo_url TEXT,
      about_intro TEXT NOT NULL,
      about_approach TEXT NOT NULL,
      about_workflow TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      whatsapp_number TEXT NOT NULL,
      location TEXT NOT NULL,
      instagram_url TEXT NOT NULL,
      youtube_url TEXT NOT NULL,
      twitter_url TEXT NOT NULL,
      facebook_url TEXT NOT NULL,
      currency_symbol TEXT NOT NULL DEFAULT '₹',
      is_published INTEGER NOT NULL DEFAULT 1,
      draft_json TEXT,
      updated_at TEXT NOT NULL,
      published_at TEXT
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      cover_image_url TEXT,
      is_enabled INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media_items (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL CHECK (type IN ('photo', 'video')),
      title TEXT NOT NULL,
      subject_name TEXT NOT NULL DEFAULT '',
      category_id TEXT,
      description TEXT NOT NULL DEFAULT '',
      media_url TEXT NOT NULL,
      thumbnail_url TEXT,
      aspect_format TEXT NOT NULL DEFAULT 'landscape',
      shot_date TEXT,
      location TEXT NOT NULL DEFAULT '',
      is_featured INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
      sort_order INTEGER NOT NULL DEFAULT 0,
      file_size INTEGER NOT NULL DEFAULT 0,
      mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS reels (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      instagram_url TEXT NOT NULL,
      thumbnail_url TEXT,
      category_id TEXT,
      is_featured INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
      sort_order INTEGER NOT NULL DEFAULT 0,
      metric_source TEXT NOT NULL DEFAULT 'none' CHECK (metric_source IN ('none', 'manual', 'meta_api')),
      views INTEGER,
      likes INTEGER,
      comments INTEGER,
      reach INTEGER,
      engagement_rate REAL,
      metrics_updated_at TEXT,
      posted_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS services (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      cover_image_url TEXT,
      base_price REAL,
      discount_percent REAL NOT NULL DEFAULT 0,
      show_price INTEGER NOT NULL DEFAULT 0,
      is_available INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
      sort_order INTEGER NOT NULL DEFAULT 0,
      packages_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS testimonials (
      id TEXT PRIMARY KEY,
      client_name TEXT NOT NULL,
      client_role TEXT NOT NULL DEFAULT '',
      quote TEXT NOT NULL,
      rating INTEGER NOT NULL DEFAULT 5,
      is_featured INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      whatsapp TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      private_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      reference TEXT NOT NULL UNIQUE,
      customer_id TEXT,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      whatsapp TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL,
      service_id TEXT,
      service_name_snapshot TEXT NOT NULL,
      package_name_snapshot TEXT NOT NULL DEFAULT '',
      agreed_price_snapshot REAL,
      event_name TEXT NOT NULL,
      event_type TEXT NOT NULL DEFAULT '',
      preferred_date TEXT NOT NULL,
      location TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      special_requirements TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Contacted', 'Confirmed', 'Completed', 'Cancelled')),
      private_notes TEXT NOT NULL DEFAULT '',
      paid_amount REAL NOT NULL DEFAULT 0,
      payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'partial', 'paid')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
      FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS booking_history (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL,
      old_status TEXT,
      new_status TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      changed_by TEXT NOT NULL DEFAULT 'admin',
      created_at TEXT NOT NULL,
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS booking_payments (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL,
      amount REAL NOT NULL,
      method TEXT NOT NULL DEFAULT 'UPI / Bank Transfer',
      reference_note TEXT NOT NULL DEFAULT '',
      paid_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS quotations (
      id TEXT PRIMARY KEY,
      quote_number TEXT NOT NULL UNIQUE,
      customer_id TEXT,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL DEFAULT '',
      customer_phone TEXT NOT NULL DEFAULT '',
      booking_id TEXT,
      items_json TEXT NOT NULL DEFAULT '[]',
      subtotal REAL NOT NULL DEFAULT 0,
      discount_amount REAL NOT NULL DEFAULT 0,
      additional_charges REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL DEFAULT 0,
      description TEXT NOT NULL DEFAULT '',
      terms TEXT NOT NULL DEFAULT '',
      valid_until TEXT,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'accepted', 'expired')),
      delivery_channel TEXT NOT NULL DEFAULT 'none',
      delivery_status TEXT NOT NULL DEFAULT 'not_sent' CHECK (delivery_status IN ('not_sent', 'not_connected', 'manual_shared', 'sent', 'failed')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS integration_logs (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      event_type TEXT NOT NULL,
      status TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  seedInitialData();
}

function seedInitialData() {
  const now = new Date().toISOString();

  // Seed admin user if none exists
  const adminCount = db.prepare('SELECT COUNT(*) as c FROM admin_users').get().c;
  if (adminCount === 0) {
    const email = (process.env.ADMIN_EMAIL || 'admin@ukg.media').trim().toLowerCase();
    const password = process.env.ADMIN_INITIAL_PASSWORD || 'UKGMedia@2026';
    db.prepare(`
      INSERT INTO admin_users (id, email, password_hash, name, role, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(crypto.randomUUID(), email, hashPassword(password), 'UKG Creator', 'owner', now, now);
    console.log(`[db] Initialized local admin account: ${email}`);
  }

  // Seed branding singleton
  const brandingExists = db.prepare('SELECT id FROM site_branding WHERE id = 1').get();
  if (!brandingExists) {
    db.prepare(`
      INSERT INTO site_branding (
        id, brand_name, creator_name, tagline, description,
        logo_url, logo_height_px, logo_fit, favicon_url,
        primary_color, secondary_color, accent_color,
        hero_title, hero_subtitle, hero_image_url, about_photo_url,
        about_intro, about_approach, about_workflow,
        email, phone, whatsapp_number, location,
        instagram_url, youtube_url, twitter_url, facebook_url,
        currency_symbol, is_published, draft_json, updated_at, published_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      1,
      'UKG.MEDIA',
      'UKG',
      'Photography, Videography & Reels',
      'Cinematic photography, automotive visuals, event storytelling, and high-retention Instagram Reels.',
      null,
      36,
      'contain',
      null,
      '#070708',
      '#141418',
      '#d49b3e',
      'Cinema in your pocket. Stories built to stop the scroll.',
      'Cinematic photography, videography, and bespoke Instagram Reels for cars, bikes, celebrations, and travel — fast, agile, and color-graded with intent.',
      null,
      null,
      'I am an independent photographer, videographer, and Instagram Reel creator dedicated to crafting cinematic visual storytelling with intent and pacing.',
      'Every frame is planned for light, motion, and emotional energy — moving close to the action to capture candid moments and deliver polished edits tailored for modern screens and social feeds.',
      'Captured on an iPhone Pro Max workflow using ProRAW & 4K Log profiles, stabilized handheld movement, natural and practical lighting, and calibrated color grading designed for both full-screen web viewing and vertical social formats.',
      'hello@ukg.media',
      '+91 98000 00000',
      '919800000000',
      'India — Available for Travel',
      'https://instagram.com/',
      'https://youtube.com/',
      '',
      '',
      '₹',
      1,
      null,
      now,
      now
    );
  }

  // Seed initial photography categories (PDF page 3)
  const catCount = db.prepare('SELECT COUNT(*) as c FROM categories').get().c;
  if (catCount === 0) {
    const categories = [
      { name: 'Cars', description: 'Night rollers, static cinematic sets, and automotive detail frames.' },
      { name: 'Bikes', description: 'Golden-hour motorcycle features, exhaust soundscapes, and riding reels.' },
      { name: 'Portraits', description: 'Moody editorial portraits, creator headshots, and natural-light frames.' },
      { name: 'Birthday Parties', description: 'Candid celebration coverage, decor highlights, and same-day reel edits.' },
      { name: 'Weddings', description: 'Intimate ceremonies, candid emotion, sangeet energy, and vertical highlight reels.' },
      { name: 'Festivals', description: 'Vibrant night lights, crowd energy, cultural moments, and atmospheric grades.' },
      { name: 'Travel', description: 'Coastal roads, twilight horizons, and visual diaries from the road.' },
      { name: 'Events', description: 'Live gatherings, brand launches, meetups, and dynamic recap films.' },
    ];
    const insertCat = db.prepare(`
      INSERT INTO categories (id, name, slug, description, cover_image_url, is_enabled, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, NULL, 1, ?, ?, ?)
    `);
    categories.forEach((c, idx) => {
      insertCat.run(crypto.randomUUID(), c.name, slugify(c.name), c.description, idx, now, now);
    });
  }

  // Seed initial services (PDF page 5) — NO hardcoded fake real rates! Default to Contact for Pricing.
  const svcCount = db.prepare('SELECT COUNT(*) as c FROM services').get().c;
  if (svcCount === 0) {
    const services = [
      {
        name: 'Car Photography',
        description: 'Static night & golden-hour automotive shoots tailored for owners, clubs, and showrooms.',
        tiers: ['Single-location shoot & 12 graded photos', 'Two-location shoot, 25 graded photos & rolling frames', 'Full showcase shoot, 40+ photos & cinematic vertical Reel'],
      },
      {
        name: 'Bike Photography',
        description: 'Dynamic motorcycle stills and moody detail sequences built to highlight lines, chrome, and rider character.',
        tiers: ['Golden-hour session with 12 edited frames', 'Multi-spot session with 25 frames & rider portraits', 'Full feature shoot + short exhaust/motion Reel'],
      },
      {
        name: 'Portrait Photography',
        description: 'Editorial portraits for creators, artists, founders, and personal milestones with natural direction.',
        tiers: ['45-min outdoor session & 10 retouched portraits', '90-min multi-outfit session & 20 portraits', 'Creative direction session, 30+ portraits & BTS Reel'],
      },
      {
        name: 'Birthday Party Photography',
        description: 'Candid celebration coverage capturing guests, cake cutting, atmosphere, and spontaneous moments.',
        tiers: ['Up to 2 hours event coverage & digital gallery', 'Up to 4 hours coverage + highlight clip', 'Full event photo coverage + edited party Reel'],
      },
      {
        name: 'Wedding Photography',
        description: 'Agile photography capturing intimate candid moments, ceremonies, and behind-the-scenes emotion.',
        tiers: ['Single ceremony coverage', 'Full-day candid photo & highlight coverage', 'Multi-day wedding content creation + daily Reels'],
      },
      {
        name: 'Event Photography',
        description: 'Fast-turnaround photo coverage for meets, launches, live nights, and community gatherings.',
        tiers: ['2-hour meetup/event coverage', 'Half-day event coverage & fast selects', 'Full event coverage + social-ready highlight pack'],
      },
      {
        name: 'Festival Photography',
        description: 'Atmospheric low-light frames capturing lights, traditions, crowds, and rich color stories.',
        tiers: ['Evening session & 15 graded stills', 'Extended night coverage & 30 stills', 'Full festival story + vertical recap Reel'],
      },
      {
        name: 'Travel Photography',
        description: 'Destination visual diaries, road-trip storytelling, and hospitality frames.',
        tiers: ['Half-day destination shoot', 'Full-day travel story set', 'Multi-day travel photo & Reel pack'],
      },
      {
        name: 'Cinematic Videography',
        description: '4K Log cinematography with intentional camera movement, sound design, and film-inspired color grading.',
        tiers: ['30-second horizontal or vertical edit', '60-90 second cinematic showcase film', 'Full event/brand film + vertical cutdowns'],
      },
      {
        name: 'Instagram Reel Creation',
        description: 'Concept-to-edit vertical Reels built for pacing, clean transitions, beat sync, and organic reach.',
        tiers: ['Single edited Reel (shoot + cut)', '3-Reel monthly creator bundle', '6-Reel campaign package with hooks & covers'],
      },
      {
        name: 'Video Editing',
        description: 'Post-production editing, pacing, sound design, captions, and cinematic grading for your supplied footage.',
        tiers: ['Short-form Reel/TikTok edit (up to 45s)', 'Extended vertical or YouTube edit', 'Priority multi-video editing retainer'],
      },
    ];

    const insertSvc = db.prepare(`
      INSERT INTO services (
        id, name, slug, description, cover_image_url, base_price, discount_percent,
        show_price, is_available, status, sort_order, packages_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, NULL, NULL, 0, 0, 1, 'published', ?, ?, ?, ?)
    `);

    services.forEach((s, idx) => {
      const packages = [
        {
          id: `${slugify(s.name)}-basic`,
          tier: 'Basic',
          name: 'Basic',
          price: null,
          show_price: false,
          features: [s.tiers[0], 'Calibrated color grading', 'Digital delivery link'],
          delivery_time: '3–5 days',
        },
        {
          id: `${slugify(s.name)}-standard`,
          tier: 'Standard',
          name: 'Standard',
          price: null,
          show_price: false,
          features: [s.tiers[1], 'Priority grading & selects', 'Web + social resolution exports'],
          delivery_time: '2–4 days',
        },
        {
          id: `${slugify(s.name)}-premium`,
          tier: 'Premium',
          name: 'Premium',
          price: null,
          show_price: false,
          features: [s.tiers[2], 'Express turnaround option', 'Cover frame & revision round'],
          delivery_time: '24–72 hrs',
        },
      ];
      insertSvc.run(crypto.randomUUID(), s.name, slugify(s.name), s.description, idx, JSON.stringify(packages), now, now);
    });
  }

  // Register locally generated showcase images if present on disk (idempotent by media_url)
  const showcaseSeeds = [
    {
      file: 'featured-bmw-m4-night.jpg',
      title: 'BMW M4 Cinematic Shoot',
      subject: 'BMW M4 Coupe',
      categorySlug: 'cars',
      aspect: 'landscape',
      location: 'Urban District',
      description: 'Moody night automotive frame shot on iPhone Pro Max ProRAW with wet-asphalt amber reflections.',
      sortOrder: 0,
      setHero: true,
    },
    {
      file: 'featured-royal-enfield.jpg',
      title: 'Royal Enfield Golden Hour',
      subject: 'Royal Enfield Classic',
      categorySlug: 'bikes',
      aspect: 'landscape',
      location: 'Coastal Highway',
      description: 'Golden-hour motorcycle feature framed against coastal hills with warm backlight flare.',
      sortOrder: 1,
    },
    {
      file: 'featured-wedding-twilight.jpg',
      title: 'Rahul & Priya Wedding',
      subject: 'Twilight Ceremony',
      categorySlug: 'weddings',
      aspect: 'landscape',
      location: 'Heritage Courtyard',
      description: 'Candid wedding walk beneath glowing fairy lights and warm marigold bokeh at dusk.',
      sortOrder: 2,
    },
    {
      file: 'featured-goa-twilight.jpg',
      title: 'Goa Coastline Diary',
      subject: 'Goa Trip',
      categorySlug: 'travel',
      aspect: 'landscape',
      location: 'Goa, India',
      description: 'Volcanic shoreline, palm silhouettes, and deep twilight waves catching amber sunset light.',
      sortOrder: 3,
    },
    {
      file: 'featured-festival-lights.jpg',
      title: 'Night Festival Lights',
      subject: 'Diwali / Night Festival',
      categorySlug: 'festivals',
      aspect: 'portrait',
      location: 'Old Quarter',
      description: 'Glowing brass diyas and floating golden lanterns captured handheld in low-light ProRAW.',
      sortOrder: 4,
    },
    {
      file: 'creator-portrait.jpg',
      title: 'Creator Studio Portrait',
      subject: 'UKG Filmmaker',
      categorySlug: 'portraits',
      aspect: 'portrait',
      location: 'Studio Session',
      description: 'Editorial creator portrait under warm amber rim lighting.',
      sortOrder: 5,
      setAbout: true,
    },
  ];

  const existingMediaUrls = new Set(
    db.prepare('SELECT media_url FROM media_items').all().map((r) => r.media_url)
  );
  const insertShowcase = db.prepare(`
    INSERT INTO media_items (
      id, type, title, subject_name, category_id, description, media_url, thumbnail_url,
      aspect_format, shot_date, location, is_featured, status, sort_order, file_size, mime_type, created_at, updated_at
    ) VALUES (?, 'photo', ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'published', ?, ?, 'image/jpeg', ?, ?)
  `);

  for (const item of showcaseSeeds) {
    const filePath = path.join(UPLOADS_DIR, item.file);
    const seedPath = path.join(SEED_ASSETS_DIR, item.file);
    if (!fs.existsSync(filePath) && fs.existsSync(seedPath)) {
      fs.copyFileSync(seedPath, filePath);
    }
    const url = `/uploads/${item.file}`;
    if (!fs.existsSync(filePath)) continue;
    if (!existingMediaUrls.has(url)) {
      const cat = db.prepare('SELECT id FROM categories WHERE slug = ?').get(item.categorySlug);
      const stat = fs.statSync(filePath);
      insertShowcase.run(
        crypto.randomUUID(),
        item.title,
        item.subject,
        cat?.id || null,
        item.description,
        url,
        url,
        item.aspect,
        now.slice(0, 10),
        item.location,
        item.sortOrder,
        stat.size,
        now,
        now
      );
      existingMediaUrls.add(url);
    }
    if (item.setHero) {
      db.prepare('UPDATE site_branding SET hero_image_url = COALESCE(hero_image_url, ?) WHERE id = 1').run(url);
    }
    if (item.setAbout) {
      db.prepare('UPDATE site_branding SET about_photo_url = COALESCE(about_photo_url, ?) WHERE id = 1').run(url);
    }
  }
}

export function generateBookingReference() {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `UKG-${year}-${suffix}`;
}

export function generateQuoteNumber() {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `QT-${year}-${suffix}`;
}
