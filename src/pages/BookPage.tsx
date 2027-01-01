import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, MessageCircle, Calendar, ArrowLeft, Info } from 'lucide-react';
import { useBranding } from '../contexts/BrandingContext';
import { useToast } from '../contexts/ToastContext';
import { api } from '../lib/api';
import { buildWhatsAppLink, formatCurrency, formatDate } from '../lib/utils';
import type { ServiceItem } from '../types';

export const BookPage: React.FC = () => {
  const { branding } = useBranding();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<{
    reference: string;
    service_name: string;
    package_name: string;
    preferred_date: string;
    status: string;
    notifications: any;
  } | null>(null);

  const [form, setForm] = useState({
    customer_name: '',
    phone: '',
    whatsapp: '',
    email: '',
    service_id: searchParams.get('service') || '',
    package_name: searchParams.get('package') || '',
    event_name: '',
    event_type: '',
    preferred_date: '',
    location: '',
    description: '',
    special_requirements: '',
  });

  useEffect(() => {
    api.getPublicServices().then(setServices).catch(() => {});
  }, []);

  const selectedService = services.find((s) => s.id === form.service_id);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.submitBooking(form);
      setConfirmation(res);
      showToast(`Booking submitted! Reference: ${res.reference}`, 'success');
    } catch (err: any) {
      setError(err.message || 'Could not submit booking. Please check your details.');
      showToast(err.message || 'Booking submission failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmation) {
    const waSummary = buildWhatsAppLink(
      branding.whatsapp_number || branding.phone,
      `Hi ${branding.brand_name}! I submitted a booking request.\nRef: ${confirmation.reference}\nName: ${form.customer_name}\nService: ${confirmation.service_name}${confirmation.package_name ? ` (${confirmation.package_name})` : ''}\nDate: ${confirmation.preferred_date}\nLocation: ${form.location}`
    );

    return (
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-16 sm:py-24">
        <div className="glass-panel rounded-3xl p-8 sm:p-10 text-center space-y-6 border border-emerald-500/25">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div>
            <p className="font-mono-tech text-xs uppercase tracking-[0.2em] text-emerald-400">Booking Received</p>
            <h1 className="mt-2 font-display text-3xl font-bold text-white">Request Confirmed</h1>
            <p className="mt-2 text-sm text-[#9a9891]">
              Your request is saved securely. Keep your booking reference below for updates.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/40 p-5 space-y-2 text-sm">
            <p className="font-mono-tech text-xs uppercase tracking-widest text-[#8d8b84]">Booking Reference</p>
            <p className="font-mono-tech text-2xl font-bold text-[var(--brand-accent)]">{confirmation.reference}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-white/10 text-left text-xs text-[#cfcdc5]">
              <div><span className="text-[#7d7b74]">Service:</span> {confirmation.service_name}</div>
              <div><span className="text-[#7d7b74]">Package:</span> {confirmation.package_name || 'Standard / Custom'}</div>
              <div><span className="text-[#7d7b74]">Date:</span> {formatDate(confirmation.preferred_date)}</div>
              <div><span className="text-[#7d7b74]">Status:</span> {confirmation.status}</div>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-left text-xs text-[#9a9891] flex items-start gap-2.5">
            <Info className="h-4 w-4 text-[var(--brand-accent)] shrink-0 mt-0.5" />
            <span>
              {confirmation.notifications?.email?.sent
                ? 'A confirmation email was sent via the configured email provider.'
                : 'Automated WhatsApp & email notifications are not yet connected on this studio instance. You can share your reference directly via WhatsApp below.'}
            </span>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {waSummary && (
              <a href={waSummary} target="_blank" rel="noreferrer" className="btn-primary px-6 py-3">
                <MessageCircle className="h-4 w-4" /> Send via WhatsApp
              </a>
            )}
            <Link to="/" className="btn-secondary px-6 py-3">
              <ArrowLeft className="h-4 w-4" /> Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      <div>
        <p className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--brand-accent)]">Bookings</p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold text-white">Book a Session</h1>
        <p className="mt-3 max-w-2xl text-sm sm:text-base text-[#9a9891]">
          Share your event, car, bike, or Reel requirements. You will receive a unique booking reference immediately once saved.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6">
        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/12 px-4 py-3 text-sm text-red-200" role="alert">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="customer_name" className="block text-xs font-medium text-[#b8b6ae] mb-1.5">
              Full Name <span className="text-[var(--brand-accent)]">*</span>
            </label>
            <input
              id="customer_name"
              required
              value={form.customer_name}
              onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
              placeholder="Your name"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-xs font-medium text-[#b8b6ae] mb-1.5">
              Email Address <span className="text-[var(--brand-accent)]">*</span>
            </label>
            <input
              id="email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="phone" className="block text-xs font-medium text-[#b8b6ae] mb-1.5">
              Phone Number <span className="text-[var(--brand-accent)]">*</span>
            </label>
            <input
              id="phone"
              type="tel"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+91 98XXXXXXXX"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="whatsapp" className="block text-xs font-medium text-[#b8b6ae] mb-1.5">
              WhatsApp Number (if different)
            </label>
            <input
              id="whatsapp"
              type="tel"
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              placeholder="Same as phone if blank"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="service_id" className="block text-xs font-medium text-[#b8b6ae] mb-1.5">
              Service <span className="text-[var(--brand-accent)]">*</span>
            </label>
            <select
              id="service_id"
              required
              value={form.service_id}
              onChange={(e) => setForm({ ...form, service_id: e.target.value, package_name: '' })}
              className="input-field"
            >
              <option value="">Select a service...</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.show_price && s.base_price !== null
                    ? ` — ${formatCurrency(s.base_price, branding.currency_symbol)}`
                    : ' — Contact for Pricing'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="package_name" className="block text-xs font-medium text-[#b8b6ae] mb-1.5">
              Package Tier
            </label>
            <select
              id="package_name"
              value={form.package_name}
              onChange={(e) => setForm({ ...form, package_name: e.target.value })}
              className="input-field"
              disabled={!selectedService}
            >
              <option value="">{selectedService ? 'Custom / Decide later' : 'Select service first'}</option>
              {selectedService?.packages?.map((p) => (
                <option key={p.id} value={p.name || p.tier}>
                  {p.name || p.tier}
                  {p.show_price && p.price !== null
                    ? ` — ${formatCurrency(p.price, branding.currency_symbol)}`
                    : ' — Contact for Pricing'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="event_name" className="block text-xs font-medium text-[#b8b6ae] mb-1.5">
              Event / Subject Name <span className="text-[var(--brand-accent)]">*</span>
            </label>
            <input
              id="event_name"
              required
              value={form.event_name}
              onChange={(e) => setForm({ ...form, event_name: e.target.value })}
              placeholder="e.g. BMW M4 Night Shoot, Arjun's Birthday"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="preferred_date" className="block text-xs font-medium text-[#b8b6ae] mb-1.5">
              Preferred Date <span className="text-[var(--brand-accent)]">*</span>
            </label>
            <div className="relative">
              <input
                id="preferred_date"
                type="date"
                required
                value={form.preferred_date}
                onChange={(e) => setForm({ ...form, preferred_date: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="location" className="block text-xs font-medium text-[#b8b6ae] mb-1.5">
              Location / Venue <span className="text-[var(--brand-accent)]">*</span>
            </label>
            <input
              id="location"
              required
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="City, venue, or outdoor route"
              className="input-field"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="description" className="block text-xs font-medium text-[#b8b6ae] mb-1.5">
              Project Description
            </label>
            <textarea
              id="description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Tell us the vibe, expected duration, number of Reels or photos..."
              className="input-field resize-y"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="special_requirements" className="block text-xs font-medium text-[#b8b6ae] mb-1.5">
              Special Requirements & Additional Notes
            </label>
            <textarea
              id="special_requirements"
              rows={2}
              value={form.special_requirements}
              onChange={(e) => setForm({ ...form, special_requirements: e.target.value })}
              placeholder="Deadlines, reference links, music preferences, parking notes..."
              className="input-field resize-y"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-white/10 pt-6">
          <p className="text-xs text-[#8d8b84] inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-[var(--brand-accent)]" />
            Submitting saves your request and generates an instant booking reference.
          </p>
          <button type="submit" disabled={submitting} className="btn-primary px-8 py-3">
            {submitting ? 'Submitting...' : 'Submit Booking Request'}
          </button>
        </div>
      </form>
    </div>
  );
};
