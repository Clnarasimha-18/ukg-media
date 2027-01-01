import type {
  AdminUser,
  AnalyticsReport,
  Booking,
  Category,
  Customer,
  DashboardOverview,
  IntegrationStatus,
  MediaItem,
  Quotation,
  ReelItem,
  ServiceItem,
  SiteBranding,
  Testimonial,
} from '../types';

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(message: string, status: number, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  if (init.body && !(init.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers,
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    throw new ApiError(json?.error || `Request failed (${res.status})`, res.status, json);
  }
  return json as T;
}

export interface UploadedFileResult {
  url: string;
  filename: string;
  original_name: string;
  mime_type: string;
  size: number;
}

export function uploadFilesWithProgress(
  files: File[],
  onProgress?: (percent: number) => void
): Promise<UploadedFileResult[]> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    files.forEach((f) => form.append('files', f));
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/upload', true);
    xhr.withCredentials = true;
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(data.files || []);
        } else {
          reject(new ApiError(data.error || `Upload failed (${xhr.status})`, xhr.status, data));
        }
      } catch {
        reject(new ApiError('Invalid server response during upload.', xhr.status));
      }
    };
    xhr.onerror = () => reject(new ApiError('Network error during file upload.', 0));
    xhr.send(form);
  });
}

export const api = {
  // Public
  getPublicBranding: () => request<SiteBranding>('/api/public/branding'),
  getPublicCategories: () => request<Category[]>('/api/public/categories'),
  getPublicMedia: (params?: { type?: 'photo' | 'video'; category_id?: string; featured?: boolean; search?: string }) => {
    const sp = new URLSearchParams();
    if (params?.type) sp.set('type', params.type);
    if (params?.category_id && params.category_id !== 'all') sp.set('category_id', params.category_id);
    if (params?.featured) sp.set('featured', 'true');
    if (params?.search) sp.set('search', params.search);
    return request<MediaItem[]>(`/api/public/media${sp.toString() ? `?${sp}` : ''}`);
  },
  getPublicReels: (params?: { featured?: boolean; category_id?: string }) => {
    const sp = new URLSearchParams();
    if (params?.featured) sp.set('featured', 'true');
    if (params?.category_id && params.category_id !== 'all') sp.set('category_id', params.category_id);
    return request<ReelItem[]>(`/api/public/reels${sp.toString() ? `?${sp}` : ''}`);
  },
  getPublicServices: () => request<ServiceItem[]>('/api/public/services'),
  getPublicTestimonials: () => request<Testimonial[]>('/api/public/testimonials'),
  submitBooking: (payload: Record<string, any>) =>
    request<{
      reference: string;
      service_name: string;
      package_name: string;
      preferred_date: string;
      status: string;
      notifications: any;
    }>('/api/public/bookings', { method: 'POST', body: JSON.stringify(payload) }),

  // Auth
  login: (email: string, password: string) =>
    request<{ user: AdminUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  me: () => request<{ user: AdminUser }>('/api/auth/me'),
  updateAccount: (payload: { current_password: string; new_password?: string; name?: string; email?: string }) =>
    request<{ ok: boolean; user: AdminUser }>('/api/admin/account/password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Overview & Analytics
  getOverview: () => request<DashboardOverview>('/api/admin/overview'),
  getAnalytics: (params: { range: string; granularity: 'daily' | 'monthly' }) =>
    request<AnalyticsReport>(`/api/admin/analytics?range=${encodeURIComponent(params.range)}&granularity=${params.granularity}`),

  // Branding & Testimonials
  getAdminBranding: () => request<SiteBranding>('/api/admin/branding'),
  saveBranding: (action: 'draft' | 'publish', data: Partial<SiteBranding>) =>
    request<SiteBranding>('/api/admin/branding', {
      method: 'PUT',
      body: JSON.stringify({ action, data }),
    }),
  getAdminTestimonials: () => request<Testimonial[]>('/api/admin/testimonials'),
  createTestimonial: (data: Partial<Testimonial>) =>
    request<Testimonial>('/api/admin/testimonials', { method: 'POST', body: JSON.stringify(data) }),
  updateTestimonial: (id: string, data: Partial<Testimonial>) =>
    request<Testimonial>(`/api/admin/testimonials/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteTestimonial: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/testimonials/${id}`, { method: 'DELETE' }),

  // Categories
  getAdminCategories: () => request<Category[]>('/api/admin/categories'),
  createCategory: (data: Partial<Category>) =>
    request<Category>('/api/admin/categories', { method: 'POST', body: JSON.stringify(data) }),
  updateCategory: (id: string, data: Partial<Category>) =>
    request<Category>(`/api/admin/categories/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  reorderCategories: (ordered_ids: string[]) =>
    request<{ ok: boolean }>('/api/admin/categories/reorder', { method: 'PUT', body: JSON.stringify({ ordered_ids }) }),
  deleteCategory: (id: string, body?: { resolution: 'move' | 'uncategorize'; target_category_id?: string }) =>
    request<{ ok: boolean }>(`/api/admin/categories/${id}`, {
      method: 'DELETE',
      body: body ? JSON.stringify(body) : undefined,
    }),

  // Media
  getAdminMedia: (params?: { type?: 'photo' | 'video'; status?: string; category_id?: string; search?: string }) => {
    const sp = new URLSearchParams();
    if (params?.type) sp.set('type', params.type);
    if (params?.status && params.status !== 'all') sp.set('status', params.status);
    if (params?.category_id && params.category_id !== 'all') sp.set('category_id', params.category_id);
    if (params?.search) sp.set('search', params.search);
    return request<MediaItem[]>(`/api/admin/media${sp.toString() ? `?${sp}` : ''}`);
  },
  createMedia: (data: Partial<MediaItem>) =>
    request<MediaItem>('/api/admin/media', { method: 'POST', body: JSON.stringify(data) }),
  updateMedia: (id: string, data: Partial<MediaItem>) =>
    request<MediaItem>(`/api/admin/media/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  reorderMedia: (ordered_ids: string[]) =>
    request<{ ok: boolean }>('/api/admin/media/reorder', { method: 'PUT', body: JSON.stringify({ ordered_ids }) }),
  deleteMedia: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/media/${id}`, { method: 'DELETE' }),

  // Reels
  getAdminReels: () => request<ReelItem[]>('/api/admin/reels'),
  createReel: (data: Partial<ReelItem>) =>
    request<ReelItem>('/api/admin/reels', { method: 'POST', body: JSON.stringify(data) }),
  updateReel: (id: string, data: Partial<ReelItem>) =>
    request<ReelItem>(`/api/admin/reels/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  reorderReels: (ordered_ids: string[]) =>
    request<{ ok: boolean }>('/api/admin/reels/reorder', { method: 'PUT', body: JSON.stringify({ ordered_ids }) }),
  deleteReel: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/reels/${id}`, { method: 'DELETE' }),

  // Services
  getAdminServices: () => request<ServiceItem[]>('/api/admin/services'),
  createService: (data: Partial<ServiceItem>) =>
    request<ServiceItem>('/api/admin/services', { method: 'POST', body: JSON.stringify(data) }),
  updateService: (id: string, data: Partial<ServiceItem>) =>
    request<ServiceItem>(`/api/admin/services/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  reorderServices: (ordered_ids: string[]) =>
    request<{ ok: boolean }>('/api/admin/services/reorder', { method: 'PUT', body: JSON.stringify({ ordered_ids }) }),
  deleteService: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/services/${id}`, { method: 'DELETE' }),

  // Bookings
  getAdminBookings: (params?: { status?: string; search?: string }) => {
    const sp = new URLSearchParams();
    if (params?.status && params.status !== 'all') sp.set('status', params.status);
    if (params?.search) sp.set('search', params.search);
    return request<Booking[]>(`/api/admin/bookings${sp.toString() ? `?${sp}` : ''}`);
  },
  getAdminBooking: (id: string) => request<Booking>(`/api/admin/bookings/${id}`),
  updateBooking: (id: string, data: Partial<Booking> & { history_note?: string }) =>
    request<Booking>(`/api/admin/bookings/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  recordPayment: (bookingId: string, payload: { amount: number; method: string; reference_note?: string; paid_at?: string }) =>
    request<Booking>(`/api/admin/bookings/${bookingId}/payments`, { method: 'POST', body: JSON.stringify(payload) }),
  deleteBooking: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/bookings/${id}`, { method: 'DELETE' }),

  // Customers
  getAdminCustomers: (search?: string) =>
    request<Customer[]>(`/api/admin/customers${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  getAdminCustomer: (id: string) => request<Customer>(`/api/admin/customers/${id}`),
  createCustomer: (data: Partial<Customer>) =>
    request<Customer>('/api/admin/customers', { method: 'POST', body: JSON.stringify(data) }),
  updateCustomer: (id: string, data: Partial<Customer>) =>
    request<Customer>(`/api/admin/customers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteCustomer: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/customers/${id}`, { method: 'DELETE' }),

  // Quotations
  getAdminQuotations: () => request<Quotation[]>('/api/admin/quotations'),
  createQuotation: (data: Partial<Quotation>) =>
    request<Quotation>('/api/admin/quotations', { method: 'POST', body: JSON.stringify(data) }),
  updateQuotation: (id: string, data: Partial<Quotation>) =>
    request<Quotation>(`/api/admin/quotations/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deliverQuotation: (id: string, channel: 'whatsapp' | 'email') =>
    request<{ ok: boolean; delivery_status: string; detail?: any }>(`/api/admin/quotations/${id}/deliver`, {
      method: 'POST',
      body: JSON.stringify({ channel }),
    }),
  deleteQuotation: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/quotations/${id}`, { method: 'DELETE' }),

  // Integrations
  getIntegrations: () => request<{ integrations: IntegrationStatus[]; logs: any[] }>('/api/admin/integrations'),
  configureIntegrations: (updates: Record<string, string>) =>
    request<{ ok: boolean; integrations: IntegrationStatus[] }>('/api/admin/integrations/configure', {
      method: 'POST',
      body: JSON.stringify({ updates }),
    }),
  verifyIntegration: (provider: string) =>
    request<{ ok: boolean; status_label: string; message: string; data?: any }>(`/api/admin/integrations/${provider}/verify`, {
      method: 'POST',
    }),
};
