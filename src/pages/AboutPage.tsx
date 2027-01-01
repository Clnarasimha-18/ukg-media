import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Instagram,
  Aperture,
  Sparkles,
  Youtube,
  MapPin,
  Mail,
  Phone,
  MessageCircle,
  Camera,
  UserCircle2,
  ArrowRight,
} from 'lucide-react';
import { useBranding } from '../contexts/BrandingContext';
import { api } from '../lib/api';
import { buildWhatsAppLink } from '../lib/utils';
import type { MediaItem } from '../types';

export const AboutPage: React.FC = () => {
  const { branding } = useBranding();
  const [photos, setPhotos] = useState<MediaItem[]>([]);
  const [counts, setCounts] = useState({ photos: 0, videos: 0, reels: 0, services: 0 });

  useEffect(() => {
    Promise.all([
      api.getPublicMedia({ type: 'photo' }),
      api.getPublicMedia({ type: 'video' }),
      api.getPublicReels(),
      api.getPublicServices(),
    ])
      .then(([p, v, r, s]) => {
        setPhotos(p.slice(0, 4));
        setCounts({ photos: p.length, videos: v.length, reels: r.length, services: s.length });
      })
      .catch(() => {});
  }, []);

  const waLink = buildWhatsAppLink(
    branding.whatsapp_number || branding.phone,
    `Hi ${branding.creator_name || branding.brand_name}, I saw your profile on ${branding.brand_name} and would like to connect.`
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-20 space-y-16">
      {/* Main Creator Profile Card */}
      <div className="grid grid-cols-1 lg:grid-cols-[400px_1fr] gap-10 lg:gap-14 items-start">
        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#111114] aspect-[3/4] max-h-[460px] lg:max-h-none w-full shadow-2xl">
            {branding.about_photo_url ? (
              <img
                src={branding.about_photo_url}
                alt={branding.creator_name || branding.brand_name}
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#19181d] to-[#0a0a0c]">
                <UserCircle2 className="h-14 w-14 text-[var(--brand-accent)]/70 mb-4" />
                <p className="font-display text-xl font-semibold text-white">{branding.creator_name}</p>
                <p className="mt-1 text-xs text-[#8d8b84]">Creator Profile Photo</p>
              </div>
            )}
          </div>

          {/* Direct Contact Card */}
          <div className="glass-panel rounded-2xl p-5 space-y-3 text-xs text-[#cfcdc5]">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[var(--brand-accent)]">
              Connect Directly
            </p>
            {branding.location && (
              <p className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-[var(--brand-accent)] shrink-0" />
                <span>{branding.location}</span>
              </p>
            )}
            {branding.email && (
              <a href={`mailto:${branding.email}`} className="flex items-center gap-2 hover:text-white transition truncate">
                <Mail className="h-3.5 w-3.5 text-[var(--brand-accent)] shrink-0" />
                <span className="truncate">{branding.email}</span>
              </a>
            )}
            {branding.phone && (
              <a href={`tel:${branding.phone}`} className="flex items-center gap-2 hover:text-white transition">
                <Phone className="h-3.5 w-3.5 text-[var(--brand-accent)] shrink-0" />
                <span>{branding.phone}</span>
              </a>
            )}
            {waLink && (
              <a href={waLink} target="_blank" rel="noreferrer" className="btn-secondary w-full py-2 text-xs mt-2">
                <MessageCircle className="h-3.5 w-3.5 text-emerald-400" /> Chat on WhatsApp
              </a>
            )}
          </div>
        </div>

        <div className="space-y-8">
          <div>
            <p className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--brand-accent)]">
              Creator Profile · {branding.brand_name}
            </p>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold text-white">
              {branding.creator_name || branding.brand_name}
            </h1>
            <p className="mt-2 text-base text-[#b5b3ac]">{branding.tagline}</p>
          </div>

          {/* Live Portfolio Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Photos', value: counts.photos, to: '/photography' },
              { label: 'Videos', value: counts.videos, to: '/videos' },
              { label: 'Reels', value: counts.reels, to: '/reels' },
              { label: 'Services', value: counts.services, to: '/services' },
            ].map((stat) => (
              <Link
                key={stat.label}
                to={stat.to}
                className="glass-panel rounded-2xl p-4 hover:border-[var(--brand-accent)]/40 transition"
              >
                <p className="font-display text-2xl sm:text-3xl font-bold text-white">{stat.value}</p>
                <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[#8d8b84] mt-0.5">{stat.label}</p>
              </Link>
            ))}
          </div>

          <div className="space-y-4 text-base leading-relaxed text-[#cfcdc5]">
            <p>{branding.about_intro}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="glass-panel rounded-2xl p-6 space-y-2.5">
              <Aperture className="h-5 w-5 text-[var(--brand-accent)]" />
              <h2 className="font-display text-lg font-semibold text-white">Creative Approach</h2>
              <p className="text-sm leading-relaxed text-[#9a9891]">{branding.about_approach}</p>
            </div>
            <div className="glass-panel rounded-2xl p-6 space-y-2.5">
              <Camera className="h-5 w-5 text-[var(--brand-accent)]" />
              <h2 className="font-display text-lg font-semibold text-white">Creative Workflow</h2>
              <p className="text-sm leading-relaxed text-[#9a9891]">{branding.about_workflow}</p>
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-6 flex items-start gap-3">
            <Sparkles className="h-5 w-5 text-[var(--brand-accent)] shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display text-base font-semibold text-white">Built for Modern Screens</h3>
              <p className="text-sm text-[#9a9891] mt-1">
                Focused on natural light, clean pacing, and crisp color grading tailored for websites, portfolios, and vertical social feeds.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link to="/book" className="btn-primary px-6 py-3">
              Book a Session <ArrowUpRight className="h-4 w-4" />
            </Link>
            <Link to="/services" className="btn-secondary px-6 py-3">
              View Services & Pricing
            </Link>
            {branding.instagram_url && (
              <a
                href={branding.instagram_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white hover:border-[var(--brand-accent)] hover:text-[var(--brand-accent)] transition"
                aria-label="Instagram"
              >
                <Instagram className="h-4.5 w-4.5" />
              </a>
            )}
            {branding.youtube_url && (
              <a
                href={branding.youtube_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white hover:border-[var(--brand-accent)] hover:text-[var(--brand-accent)] transition"
                aria-label="YouTube"
              >
                <Youtube className="h-4.5 w-4.5" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Selected Work Preview */}
      {photos.length > 0 && (
        <section className="space-y-6 border-t border-white/[0.08] pt-12">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--brand-accent)]">Signature Frames</p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">Recent Work by {branding.creator_name || branding.brand_name}</h2>
            </div>
            <Link to="/photography" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#d4d2cb] hover:text-[var(--brand-accent)]">
              Full gallery <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {photos.map((p) => (
              <Link
                key={p.id}
                to="/photography"
                className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-white/10 bg-[#111114]"
              >
                <img
                  src={p.thumbnail_url || p.media_url}
                  alt={p.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-3.5">
                  <p className="font-display text-sm font-semibold text-white truncate">{p.title}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
