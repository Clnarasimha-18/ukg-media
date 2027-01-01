import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, Phone, MapPin, MessageCircle, Instagram, Youtube, ArrowUpRight } from 'lucide-react';
import { useBranding } from '../contexts/BrandingContext';
import { buildWhatsAppLink } from '../lib/utils';

export const ContactPage: React.FC = () => {
  const { branding } = useBranding();
  const waLink = buildWhatsAppLink(
    branding.whatsapp_number || branding.phone,
    `Hi ${branding.brand_name}, I would like to inquire about a shoot.`
  );

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 sm:py-20 space-y-12">
      <div className="max-w-2xl">
        <p className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--brand-accent)]">Reach Out</p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold text-white">Contact {branding.brand_name}</h1>
        <p className="mt-3 text-sm sm:text-base text-[#9a9891]">
          Have a quick question about availability, custom travel shoots, or monthly Reel packages? Reach out directly or submit a full booking request.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {branding.email && (
          <a
            href={`mailto:${branding.email}`}
            className="glass-panel rounded-2xl p-6 flex items-start gap-4 hover:border-[var(--brand-accent)]/40 transition"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--brand-accent)]/15 text-[var(--brand-accent)] shrink-0">
              <Mail className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="font-mono-tech text-[11px] uppercase tracking-widest text-[#8d8b84]">Email</p>
              <p className="mt-1 font-display text-lg font-semibold text-white truncate">{branding.email}</p>
              <p className="text-xs text-[#9a9891] mt-0.5">Direct inbox inquiry</p>
            </div>
          </a>
        )}

        {branding.phone && (
          <a
            href={`tel:${branding.phone}`}
            className="glass-panel rounded-2xl p-6 flex items-start gap-4 hover:border-[var(--brand-accent)]/40 transition"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--brand-accent)]/15 text-[var(--brand-accent)] shrink-0">
              <Phone className="h-5 w-5" />
            </div>
            <div>
              <p className="font-mono-tech text-[11px] uppercase tracking-widest text-[#8d8b84]">Phone</p>
              <p className="mt-1 font-display text-lg font-semibold text-white">{branding.phone}</p>
              <p className="text-xs text-[#9a9891] mt-0.5">Call for urgent shoot dates</p>
            </div>
          </a>
        )}

        {waLink && (
          <a
            href={waLink}
            target="_blank"
            rel="noreferrer"
            className="glass-panel rounded-2xl p-6 flex items-start gap-4 hover:border-emerald-500/40 transition"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 shrink-0">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="font-mono-tech text-[11px] uppercase tracking-widest text-[#8d8b84]">WhatsApp Chat</p>
              <p className="mt-1 font-display text-lg font-semibold text-white">Start Click-to-Chat</p>
              <p className="text-xs text-[#9a9891] mt-0.5">Fastest response for dates & Reels</p>
            </div>
          </a>
        )}

        {branding.location && (
          <div className="glass-panel rounded-2xl p-6 flex items-start gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white shrink-0">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <p className="font-mono-tech text-[11px] uppercase tracking-widest text-[#8d8b84]">Location</p>
              <p className="mt-1 font-display text-lg font-semibold text-white">{branding.location}</p>
              <p className="text-xs text-[#9a9891] mt-0.5">On-location shoots</p>
            </div>
          </div>
        )}
      </div>

      <div className="glass-panel rounded-3xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-white">Ready to lock in a shoot date?</h2>
          <p className="text-sm text-[#9a9891]">Submit your event details and get a unique booking reference right away.</p>
          <div className="flex items-center gap-3 pt-2">
            {branding.instagram_url && (
              <a
                href={branding.instagram_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-[#c8c6be] hover:text-[var(--brand-accent)]"
              >
                <Instagram className="h-4 w-4" /> Instagram
              </a>
            )}
            {branding.youtube_url && (
              <a
                href={branding.youtube_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-[#c8c6be] hover:text-[var(--brand-accent)]"
              >
                <Youtube className="h-4 w-4" /> YouTube
              </a>
            )}
          </div>
        </div>
        <Link to="/book" className="btn-primary px-7 py-3 shrink-0">
          Book a Session <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
};
