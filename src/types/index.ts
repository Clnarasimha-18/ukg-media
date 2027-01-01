export type MediaType = 'photo' | 'video';
export type PublishStatus = 'draft' | 'published';
export type AspectFormat = 'landscape' | 'portrait' | 'square' | 'vertical';
export type BookingStatus = 'New' | 'Contacted' | 'Confirmed' | 'Completed' | 'Cancelled';
export type PaymentStatus = 'unpaid' | 'partial' | 'paid';
export type MetricSource = 'none' | 'manual' | 'meta_api';
export type QuotationStatus = 'draft' | 'sent' | 'accepted' | 'expired';
export type DeliveryStatus = 'not_sent' | 'not_connected' | 'manual_shared' | 'sent' | 'failed';

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface SiteBranding {
  id: number;
  brand_name: string;
  creator_name: string;
  tagline: string;
  description: string;
  logo_url: string | null;
  logo_height_px: number;
  logo_fit: 'contain' | 'cover';
  favicon_url: string | null;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  hero_title: string;
  hero_subtitle: string;
  hero_image_url: string | null;
  about_photo_url: string | null;
  about_intro: string;
  about_approach: string;
  about_workflow: string;
  email: string;
  phone: string;
  whatsapp_number: string;
  location: string;
  instagram_url: string;
  youtube_url: string;
  twitter_url: string;
  facebook_url: string;
  currency_symbol: string;
  is_published: boolean;
  has_unpublished_draft?: boolean;
  draft?: Partial<SiteBranding> | null;
  updated_at: string;
  published_at: string | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  cover_image_url: string | null;
  is_enabled: boolean;
  sort_order: number;
  media_count?: number;
  created_at: string;
  updated_at: string;
}

export interface MediaItem {
  id: string;
  type: MediaType;
  title: string;
  subject_name: string;
  category_id: string | null;
  category_name?: string | null;
  description: string;
  media_url: string;
  thumbnail_url: string | null;
  aspect_format: AspectFormat;
  shot_date: string | null;
  location: string;
  is_featured: boolean;
  status: PublishStatus;
  sort_order: number;
  file_size: number;
  mime_type: string;
  created_at: string;
  updated_at: string;
}

export interface ReelItem {
  id: string;
  title: string;
  description: string;
  instagram_url: string;
  thumbnail_url: string | null;
  category_id: string | null;
  category_name?: string | null;
  is_featured: boolean;
  status: PublishStatus;
  sort_order: number;
  metric_source: MetricSource;
  views: number | null;
  likes: number | null;
  comments: number | null;
  reach: number | null;
  engagement_rate: number | null;
  metrics_updated_at: string | null;
  posted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ServicePackage {
  id: string;
  tier: 'Basic' | 'Standard' | 'Premium';
  name: string;
  price: number | null;
  show_price: boolean;
  features: string[];
  delivery_time: string;
}

export interface ServiceItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  cover_image_url: string | null;
  base_price: number | null;
  discount_percent: number;
  show_price: boolean;
  is_available: boolean;
  status: PublishStatus;
  sort_order: number;
  packages: ServicePackage[];
  created_at: string;
  updated_at: string;
}

export interface Testimonial {
  id: string;
  client_name: string;
  client_role: string;
  quote: string;
  rating: number;
  is_featured: boolean;
  status: PublishStatus;
  sort_order: number;
  created_at: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  whatsapp: string;
  email: string;
  private_notes: string;
  booking_count?: number;
  total_paid?: number;
  bookings?: Booking[];
  created_at: string;
  updated_at: string;
}

export interface BookingHistoryEntry {
  id: string;
  booking_id: string;
  old_status: string | null;
  new_status: string;
  note: string;
  changed_by: string;
  created_at: string;
}

export interface BookingPayment {
  id: string;
  booking_id: string;
  amount: number;
  method: string;
  reference_note: string;
  paid_at: string;
  created_at: string;
}

export interface Booking {
  id: string;
  reference: string;
  customer_id: string | null;
  customer_name: string;
  phone: string;
  whatsapp: string;
  email: string;
  service_id: string | null;
  service_name_snapshot: string;
  package_name_snapshot: string;
  agreed_price_snapshot: number | null;
  event_name: string;
  event_type: string;
  preferred_date: string;
  location: string;
  description: string;
  special_requirements: string;
  status: BookingStatus;
  private_notes: string;
  paid_amount: number;
  payment_status: PaymentStatus;
  history?: BookingHistoryEntry[];
  payments?: BookingPayment[];
  created_at: string;
  updated_at: string;
}

export interface QuotationLineItem {
  id: string;
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
}

export interface Quotation {
  id: string;
  quote_number: string;
  customer_id: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  booking_id: string | null;
  items: QuotationLineItem[];
  subtotal: number;
  discount_amount: number;
  additional_charges: number;
  total_amount: number;
  description: string;
  terms: string;
  valid_until: string | null;
  status: QuotationStatus;
  delivery_channel: string;
  delivery_status: DeliveryStatus;
  created_at: string;
  updated_at: string;
}

export interface IntegrationStatus {
  provider: 'whatsapp_click_to_chat' | 'gmail_smtp' | 'meta_instagram' | 'whatsapp_cloud' | 'resend_email';
  name: string;
  connected: boolean;
  status_label: 'Not Connected' | 'Connected' | 'Active (Free)' | 'Add Number' | 'Configuration Incomplete';
  cost_label?: string;
  missing_vars: string[];
  required_vars: string[];
  notes: string;
  last_checked_at: string;
}

export interface DashboardOverview {
  counts: {
    photos: number;
    published_photos: number;
    videos: number;
    published_videos: number;
    categories: number;
    reels: number;
    customers: number;
    services: number;
    quotations: number;
  };
  booking_counts: Record<BookingStatus, number> & { total: number };
  recorded_revenue: number;
  recent_bookings: Booking[];
  popular_services: { name: string; count: number }[];
  top_reels: ReelItem[];
  integrations: IntegrationStatus[];
  generated_at: string;
}

export interface AnalyticsReport {
  range: string;
  granularity: 'daily' | 'monthly';
  bookings_by_status: { status: BookingStatus; count: number }[];
  bookings_over_time: { period: string; bookings: number; confirmed: number; revenue: number }[];
  popular_services: { name: string; bookings: number; revenue: number }[];
  category_breakdown: { name: string; photos: number; videos: number; total: number }[];
  customer_summary: { total_customers: number; repeat_customers: number; new_this_period: number };
  revenue_summary: { recorded_paid_revenue: number; payment_entries_count: number };
  reel_metrics: {
    has_meta_api: boolean;
    api_reels_count: number;
    manual_reels_count: number;
    reels_without_metrics: number;
    items: ReelItem[];
  };
  last_updated: string;
}
