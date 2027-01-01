-- ==============================================================================
-- UKG.MEDIA — Complete Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Run this SQL inside Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper: updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Admin allowlist table (authoritative server-side RBAC for RLS)
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT 'Creator Admin',
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Non-exposed schema for SECURITY DEFINER RLS helper (never callable as a public Data API endpoint)
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS BOOLEAN AS $$
  SELECT (select auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.admin_users WHERE user_id = (select auth.uid())
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;

-- 1. Website Branding & Settings (Singleton row id = 1)
CREATE TABLE IF NOT EXISTS public.site_branding (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  brand_name TEXT NOT NULL DEFAULT 'UKG.MEDIA',
  creator_name TEXT NOT NULL DEFAULT 'UKG Creator',
  tagline TEXT NOT NULL DEFAULT 'Photography, Videography & Reels',
  description TEXT NOT NULL DEFAULT '',
  logo_url TEXT,
  logo_height_px INTEGER NOT NULL DEFAULT 36 CHECK (logo_height_px BETWEEN 20 AND 96),
  logo_fit TEXT NOT NULL DEFAULT 'contain' CHECK (logo_fit IN ('contain', 'cover')),
  favicon_url TEXT,
  primary_color TEXT NOT NULL DEFAULT '#070708',
  secondary_color TEXT NOT NULL DEFAULT '#141418',
  accent_color TEXT NOT NULL DEFAULT '#d49b3e',
  hero_title TEXT NOT NULL DEFAULT 'Cinematic visuals, shot on mobile.',
  hero_subtitle TEXT NOT NULL DEFAULT '',
  hero_image_url TEXT,
  about_photo_url TEXT,
  about_intro TEXT NOT NULL DEFAULT '',
  about_approach TEXT NOT NULL DEFAULT '',
  about_workflow TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  whatsapp_number TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  instagram_url TEXT NOT NULL DEFAULT '',
  youtube_url TEXT NOT NULL DEFAULT '',
  twitter_url TEXT NOT NULL DEFAULT '',
  facebook_url TEXT NOT NULL DEFAULT '',
  currency_symbol TEXT NOT NULL DEFAULT '₹',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  draft_json JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at TIMESTAMPTZ
);

-- 2. Dynamic Categories
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  cover_image_url TEXT,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Media Items (Photos & Videos)
CREATE TABLE IF NOT EXISTS public.media_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('photo', 'video')),
  title TEXT NOT NULL,
  subject_name TEXT NOT NULL DEFAULT '',
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  description TEXT NOT NULL DEFAULT '',
  media_url TEXT NOT NULL,
  thumbnail_url TEXT,
  aspect_format TEXT NOT NULL DEFAULT 'landscape' CHECK (aspect_format IN ('landscape', 'portrait', 'square', 'vertical')),
  shot_date DATE,
  location TEXT NOT NULL DEFAULT '',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  file_size BIGINT NOT NULL DEFAULT 0,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_media_public ON public.media_items (type, status, category_id, sort_order);

-- 4. Instagram Reels & Genuine/Manual Metrics
CREATE TABLE IF NOT EXISTS public.reels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  instagram_url TEXT NOT NULL,
  thumbnail_url TEXT,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  metric_source TEXT NOT NULL DEFAULT 'none' CHECK (metric_source IN ('none', 'manual', 'meta_api')),
  views INTEGER CHECK (views IS NULL OR views >= 0),
  likes INTEGER CHECK (likes IS NULL OR likes >= 0),
  comments INTEGER CHECK (comments IS NULL OR comments >= 0),
  reach INTEGER CHECK (reach IS NULL OR reach >= 0),
  engagement_rate NUMERIC(6,2) CHECK (engagement_rate IS NULL OR engagement_rate >= 0),
  metrics_updated_at TIMESTAMPTZ,
  posted_at DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Services & Dynamic Pricing Packages
CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  cover_image_url TEXT,
  base_price NUMERIC(12,2) CHECK (base_price IS NULL OR base_price >= 0),
  discount_percent NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 100),
  show_price BOOLEAN NOT NULL DEFAULT FALSE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  packages_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Testimonials
CREATE TABLE IF NOT EXISTS public.testimonials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name TEXT NOT NULL,
  client_role TEXT NOT NULL DEFAULT '',
  quote TEXT NOT NULL,
  rating SMALLINT NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  is_featured BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Customers (PRIVATE — admin only)
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  whatsapp TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  private_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Bookings (PUBLIC INSERT only, ADMIN read/update/delete)
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference TEXT NOT NULL UNIQUE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  whatsapp TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  service_id UUID REFERENCES public.services(id) ON DELETE SET NULL,
  service_name_snapshot TEXT NOT NULL,
  package_name_snapshot TEXT NOT NULL DEFAULT '',
  agreed_price_snapshot NUMERIC(12,2),
  event_name TEXT NOT NULL,
  event_type TEXT NOT NULL DEFAULT '',
  preferred_date DATE NOT NULL,
  location TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  special_requirements TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Contacted', 'Confirmed', 'Completed', 'Cancelled')),
  private_notes TEXT NOT NULL DEFAULT '',
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'partial', 'paid')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Booking History & Status Changes (PRIVATE)
CREATE TABLE IF NOT EXISTS public.booking_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  old_status TEXT,
  new_status TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  changed_by TEXT NOT NULL DEFAULT 'admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Recorded Booking Payments (ONLY source of real revenue)
CREATE TABLE IF NOT EXISTS public.booking_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL DEFAULT 'Bank / UPI',
  reference_note TEXT NOT NULL DEFAULT '',
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Quotations (PRIVATE)
CREATE TABLE IF NOT EXISTS public.quotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_number TEXT NOT NULL UNIQUE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL DEFAULT '',
  customer_phone TEXT NOT NULL DEFAULT '',
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  additional_charges NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  description TEXT NOT NULL DEFAULT '',
  terms TEXT NOT NULL DEFAULT '',
  valid_until DATE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'accepted', 'expired')),
  delivery_channel TEXT NOT NULL DEFAULT 'none',
  delivery_status TEXT NOT NULL DEFAULT 'not_sent' CHECK (delivery_status IN ('not_sent', 'not_connected', 'manual_shared', 'sent', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Triggers
CREATE TRIGGER trg_branding_updated BEFORE UPDATE ON public.site_branding FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_categories_updated BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_media_updated BEFORE UPDATE ON public.media_items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_reels_updated BEFORE UPDATE ON public.reels FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_services_updated BEFORE UPDATE ON public.services FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_customers_updated BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_bookings_updated BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_quotations_updated BEFORE UPDATE ON public.quotations FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- Public visitors can ONLY read published portfolio content and INSERT bookings.
-- Admin-only tables (customers, bookings reads, history, payments, quotations,
-- drafts, private notes) are strictly locked behind public.is_admin().
-- ==============================================================================

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_branding ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;

-- Explicit Data API grants (RLS still strictly governs every row)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.site_branding, public.categories, public.media_items, public.reels, public.services, public.testimonials TO anon, authenticated;
GRANT INSERT ON public.bookings TO anon, authenticated;
GRANT SELECT ON public.admin_users TO authenticated;
GRANT ALL ON public.site_branding, public.categories, public.media_items, public.reels, public.services, public.testimonials,
             public.customers, public.bookings, public.booking_history, public.booking_payments, public.quotations TO authenticated;

-- admin_users (self-read only; never allow self-insert/escalation)
CREATE POLICY "admin_users_self_read" ON public.admin_users FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

-- site_branding (public read, admin write; avoid exposing draft_json publicly via view or API)
CREATE POLICY "branding_public_read" ON public.site_branding FOR SELECT TO anon, authenticated
  USING (is_published = TRUE OR private.is_admin());
CREATE POLICY "branding_admin_all" ON public.site_branding FOR ALL TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

-- categories
CREATE POLICY "categories_public_read" ON public.categories FOR SELECT TO anon, authenticated
  USING (is_enabled = TRUE OR private.is_admin());
CREATE POLICY "categories_admin_all" ON public.categories FOR ALL TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

-- media_items
CREATE POLICY "media_public_read" ON public.media_items FOR SELECT TO anon, authenticated
  USING (status = 'published' OR private.is_admin());
CREATE POLICY "media_admin_all" ON public.media_items FOR ALL TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

-- reels
CREATE POLICY "reels_public_read" ON public.reels FOR SELECT TO anon, authenticated
  USING (status = 'published' OR private.is_admin());
CREATE POLICY "reels_admin_all" ON public.reels FOR ALL TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

-- services
CREATE POLICY "services_public_read" ON public.services FOR SELECT TO anon, authenticated
  USING (status = 'published' OR private.is_admin());
CREATE POLICY "services_admin_all" ON public.services FOR ALL TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

-- testimonials
CREATE POLICY "testimonials_public_read" ON public.testimonials FOR SELECT TO anon, authenticated
  USING (status = 'published' OR private.is_admin());
CREATE POLICY "testimonials_admin_all" ON public.testimonials FOR ALL TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

-- customers (ADMIN ONLY)
CREATE POLICY "customers_admin_all" ON public.customers FOR ALL TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

-- bookings (anonymous INSERT allowed with strict initial status='New'; reads/updates ADMIN ONLY)
CREATE POLICY "bookings_public_insert" ON public.bookings FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'New' AND paid_amount = 0 AND payment_status = 'unpaid' AND private_notes = '');
CREATE POLICY "bookings_admin_all" ON public.bookings FOR ALL TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

-- booking_history (ADMIN ONLY)
CREATE POLICY "booking_history_admin_all" ON public.booking_history FOR ALL TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

-- booking_payments (ADMIN ONLY)
CREATE POLICY "booking_payments_admin_all" ON public.booking_payments FOR ALL TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

-- quotations (ADMIN ONLY)
CREATE POLICY "quotations_admin_all" ON public.quotations FOR ALL TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

-- ==============================================================================
-- STORAGE BUCKET & POLICIES (Supabase Storage)
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('portfolio-media', 'portfolio-media', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "portfolio_media_public_read" ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'portfolio-media');

CREATE POLICY "portfolio_media_admin_upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'portfolio-media' AND private.is_admin());

CREATE POLICY "portfolio_media_admin_update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'portfolio-media' AND private.is_admin())
  WITH CHECK (bucket_id = 'portfolio-media' AND private.is_admin());

CREATE POLICY "portfolio_media_admin_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'portfolio-media' AND private.is_admin());
