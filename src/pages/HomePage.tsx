import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Play, Smartphone, Sparkles, Star, Instagram, MapPin, Youtube, UserCircle2 } from 'lucide-react';
import { useBranding } from '../contexts/BrandingContext';
import { api } from '../lib/api';
import { formatCompactNumber, formatCurrency } from '../lib/utils';
import { MetricSourceBadge } from '../components/StatusBadge';
import type { MediaItem, ReelItem, ServiceItem, Testimonial } from '../types';

export const HomePage: React.FC = () => {
  const { branding } = useBranding();
  const [photos, setPhotos] = useState<MediaItem[]>([]);
  const [videos, setVideos] = useState<MediaItem[]>([]);
  const [reels, setReels] = useState<ReelItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [counts, setCounts] = useState({ photos: 0, videos: 0, reels: 0, services: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.getPublicMedia({ type: 'photo', featured: true }),
      api.getPublicMedia({ type: 'video', featured: true }),
      api.getPublicReels({ featured: true }),
      api.getPublicServices(),
      api.getPublicTestimonials(),
    ])
      .then(async ([fp, fv, fr, sv, ts]) => {
        if (!active) return;
        // If no items are explicitly featured yet, gracefully display latest published items
        const [allP, allV, allR] = await Promise.all([
          fp.length ? Promise.resolve(fp) : api.getPublicMedia({ type: 'photo' }),
          fv.length ? Promise.resolve(fv) : api.getPublicMedia({ type: 'video' }),
          fr.length ? Promise.resolve(fr) : api.getPublicReels(),
        ]);
        if (!active) return;
        setPhotos(allP.slice(0, 6));
        setVideos(allV.slice(0, 3));
        setReels(allR.slice(0, 4));
        setServices(sv.slice(0, 6));
        setTestimonials(ts.filter((t) => t.is_featured).slice(0, 3));
        setCounts({ photos: allP.length, videos: allV.length, reels: allR.length, services: sv.length });
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const heroBg = branding.hero_image_url || photos[0]?.media_url || null;

  return (
    <div className="space-y-24 pb-24">
      {/* Cinematic Hero */}
      <section className="relative min-h-[70svh] sm:min-h-[82vh] flex items-end overflow-hidden border-b border-white/[0.08]">
        {heroBg ? (
          <img
            src={heroBg}
            alt={branding.brand_name}
            className="absolute inset-0 h-full w-full object-cover object-center scale-[1.02] brightness-[0.55]"
          />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(212,155,62,0.18),transparent_48%),linear-gradient(180deg,#0e0e11_0%,#070708_100%)]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--brand-primary)] via-[var(--brand-primary)]/45 to-black/35" />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pt-28 pb-16 sm:pb-24">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-3xl space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/45 px-4 py-1.5 text-xs font-medium text-[#e7e5de] backdrop-blur-md">
              <Smartphone className="h-3.5 w-3.5 text-[var(--brand-accent)]" />
              <span>{branding.tagline || 'Photography, Videography & Reels'}</span>
            </div>

            <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-bold leading-[1.04] tracking-tight text-white">
              {branding.hero_title || 'Cinema in your pocket. Stories built to stop the scroll.'}
            </h1>

            <p className="max-w-2xl text-base sm:text-lg leading-relaxed text-[#d0cec6]">
              {branding.hero_subtitle || branding.description}
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link to="/photography" className="btn-primary px-6 py-3 text-sm">
                Explore Portfolio
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/book" className="btn-secondary px-6 py-3 text-sm">
                Book a Session
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </motion.div>

          <div className="mt-14 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-white/10 pt-6 max-w-3xl">
            <div>
              <p className="font-mono-tech text-xs uppercase tracking-widest text-[#9a9891]">Workflow</p>
              <p className="mt-1 text-sm font-medium text-white">iPhone ProRAW & 4K Log</p>
            </div>
            <div>
              <p className="font-mono-tech text-xs uppercase tracking-widest text-[#9a9891]">Specialty</p>
              <p className="mt-1 text-sm font-medium text-white">Cars, Bikes & Events</p>
            </div>
            <div>
              <p className="font-mono-tech text-xs uppercase tracking-widest text-[#9a9891]">Formats</p>
              <p className="mt-1 text-sm font-medium text-white">Stills, Films & Reels</p>
            </div>
            <div>
              <p className="font-mono-tech text-xs uppercase tracking-widest text-[#9a9891]">Location</p>
              <p className="mt-1 text-sm font-medium text-white">{branding.location || 'Available for Travel'}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Photography */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--brand-accent)]">Selected Stills</p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-white">Featured Photography</h2>
          </div>
          <Link to="/photography" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#d4d2cb] hover:text-[var(--brand-accent)] transition">
            View full gallery <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="aspect-[4/3] rounded-2xl bg-white/[0.04] animate-pulse" />
            ))}
          </div>
        ) : photos.length === 0 ? (
          <div className="glass-panel rounded-2xl p-10 text-center">
            <p className="text-sm text-[#9a9891]">No published photos yet. Upload and publish work from the Creator Dashboard.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {photos.map((photo, idx) => (
              <motion.div
                key={photo.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: idx * 0.05 }}
              >
                <Link
                  to="/photography"
                  className="group relative block aspect-[4/3] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111114]"
                >
                  <img
                    src={photo.thumbnail_url || photo.media_url}
                    alt={photo.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent opacity-90 group-hover:opacity-100 transition" />
                  <div className="absolute bottom-0 left-0 right-0 p-5">
                    {photo.category_name && (
                      <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[var(--brand-accent)]">
                        {photo.category_name}
                      </span>
                    )}
                    <h3 className="mt-1 font-display text-lg font-semibold text-white">{photo.title}</h3>
                    {photo.location && <p className="text-xs text-[#b5b3ac]">{photo.location}</p>}
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* Featured Videos (shown when published) */}
      {videos.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--brand-accent)]">Motion</p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-white">Featured Videos</h2>
            </div>
            <Link to="/videos" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#d4d2cb] hover:text-[var(--brand-accent)] transition">
              Watch all videos <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {videos.map((vid) => (
              <Link
                key={vid.id}
                to="/videos"
                className="group relative aspect-video overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111114]"
              >
                {vid.thumbnail_url ? (
                  <img
                    src={vid.thumbnail_url}
                    alt={vid.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="h-full w-full bg-[#15151a]" />
                )}
                <div className="absolute inset-0 bg-black/45 group-hover:bg-black/30 transition flex items-center justify-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-black/50 backdrop-blur-md text-white group-hover:scale-110 transition">
                    <Play className="h-5 w-5 fill-current ml-0.5" />
                  </span>
                </div>
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/85 to-transparent p-4">
                  <h3 className="font-display text-base font-semibold text-white">{vid.title}</h3>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured Instagram Reels */}
      {reels.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--brand-accent)]">Short-Form</p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-white">Instagram Reels</h2>
            </div>
            <Link to="/reels" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#d4d2cb] hover:text-[var(--brand-accent)] transition">
              Explore all Reels <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {reels.map((reel) => (
              <a
                key={reel.id}
                href={reel.instagram_url}
                target="_blank"
                rel="noreferrer"
                className="group relative aspect-[9/14] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111114]"
              >
                {reel.thumbnail_url ? (
                  <img
                    src={reel.thumbnail_url}
                    alt={reel.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-br from-[#191920] to-[#0a0a0d] flex items-center justify-center">
                    <Instagram className="h-8 w-8 text-white/25" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/20" />
                <div className="absolute top-3 right-3">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/55 backdrop-blur-md text-white">
                    <Instagram className="h-4 w-4" />
                  </span>
                </div>
                <div className="absolute bottom-0 left-0 right-0 p-4 space-y-1.5">
                  <h3 className="font-display text-sm sm:text-base font-semibold text-white line-clamp-2">{reel.title}</h3>
                  {reel.views !== null && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono-tech text-xs text-white/80">{formatCompactNumber(reel.views)} views</span>
                      <MetricSourceBadge source={reel.metric_source} />
                    </div>
                  )}
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Dedicated Public Creator Profile Spotlight */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="glass-panel rounded-3xl overflow-hidden border border-white/10 grid grid-cols-1 lg:grid-cols-[360px_1fr] items-stretch">
          <div className="relative min-h-[320px] lg:min-h-full bg-[#0e0e12]">
            {branding.about_photo_url ? (
              <img
                src={branding.about_photo_url}
                alt={branding.creator_name || branding.brand_name}
                loading="lazy"
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center">
                <UserCircle2 className="h-16 w-16 text-white/20" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-[#111114]/30" />
          </div>

          <div className="p-7 sm:p-10 flex flex-col justify-between gap-7">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[var(--brand-accent)]">
                  Creator Profile
                </span>
                {branding.location && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-[#c8c6be]">
                    <MapPin className="h-3 w-3 text-[var(--brand-accent)]" /> {branding.location}
                  </span>
                )}
              </div>

              <div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
                  {branding.creator_name || branding.brand_name}
                </h2>
                <p className="mt-1 text-sm text-[var(--brand-accent)] font-medium">{branding.tagline}</p>
              </div>

              <p className="max-w-2xl text-sm sm:text-base leading-relaxed text-[#c5c3bb]">
                {branding.about_intro || branding.description}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {[
                  { label: 'Photos', value: counts.photos },
                  { label: 'Videos', value: counts.videos },
                  { label: 'Reels', value: counts.reels },
                  { label: 'Services', value: counts.services },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl border border-white/[0.08] bg-black/30 px-4 py-3">
                    <p className="font-display text-2xl font-bold text-white">{stat.value}</p>
                    <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[#8d8b84]">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/[0.08]">
              <Link to="/profile" className="btn-primary px-6 py-2.5 text-sm">
                View Full Profile <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/book" className="btn-secondary px-5 py-2.5 text-sm">
                Book a Session
              </Link>
              {branding.instagram_url && (
                <a
                  href={branding.instagram_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/12 bg-white/[0.04] text-white hover:border-[var(--brand-accent)] hover:text-[var(--brand-accent)] transition"
                  aria-label="Instagram"
                >
                  <Instagram className="h-4 w-4" />
                </a>
              )}
              {branding.youtube_url && (
                <a
                  href={branding.youtube_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/12 bg-white/[0.04] text-white hover:border-[var(--brand-accent)] hover:text-[var(--brand-accent)] transition"
                  aria-label="YouTube"
                >
                  <Youtube className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Services Preview */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--brand-accent)]">What We Shoot</p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-white">Services & Packages</h2>
          </div>
          <Link to="/services" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#d4d2cb] hover:text-[var(--brand-accent)] transition">
            All services & pricing <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {services.map((svc) => (
            <div
              key={svc.id}
              className="glass-panel rounded-2xl p-6 flex flex-col justify-between hover:border-[var(--brand-accent)]/40 transition"
            >
              <div>
                <Sparkles className="h-4.5 w-4.5 text-[var(--brand-accent)] mb-4" />
                <h3 className="font-display text-xl font-semibold text-white">{svc.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#9a9891] line-clamp-3">{svc.description}</p>
              </div>
              <div className="mt-6 flex items-center justify-between border-t border-white/[0.08] pt-4">
                <span className="font-mono-tech text-xs text-[#e0ded6]">
                  {svc.show_price && svc.base_price !== null
                    ? formatCurrency(svc.base_price, branding.currency_symbol)
                    : 'Contact for Pricing'}
                </span>
                <Link
                  to={`/book?service=${encodeURIComponent(svc.id)}`}
                  className="text-xs font-medium text-[var(--brand-accent)] hover:underline underline-offset-4"
                >
                  Book →
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Testimonials */}
      {testimonials.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--brand-accent)]">Client Words</p>
          <h2 className="mt-2 mb-10 font-display text-3xl sm:text-4xl font-bold text-white">Selected Testimonials</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {testimonials.map((t) => (
              <blockquote key={t.id} className="glass-panel rounded-2xl p-6 space-y-4">
                <div className="flex gap-1 text-[var(--brand-accent)]">
                  {Array.from({ length: t.rating }).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-current" />
                  ))}
                </div>
                <p className="text-sm leading-relaxed text-[#dedcd4]">“{t.quote}”</p>
                <footer className="border-t border-white/[0.07] pt-3">
                  <p className="font-display text-sm font-semibold text-white">{t.client_name}</p>
                  {t.client_role && <p className="text-xs text-[#8d8b84]">{t.client_role}</p>}
                </footer>
              </blockquote>
            ))}
          </div>
        </section>
      )}

      {/* Final Booking CTA */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#161518] via-[#0e0e11] to-[#1a140b] p-8 sm:p-14 text-center">
          <p className="font-mono-tech text-xs uppercase tracking-[0.2em] text-[var(--brand-accent)]">Ready to Create</p>
          <h2 className="mt-3 font-display text-3xl sm:text-5xl font-bold text-white max-w-2xl mx-auto">
            Let’s turn your next car shoot, event, or celebration into a story.
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#a5a39b] max-w-xl mx-auto">
            Fast turnaround, intentional grading, and custom packages tailored to what you need.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3.5">
            <Link to="/book" className="btn-primary px-7 py-3">
              Book a Session <ArrowUpRight className="h-4 w-4" />
            </Link>
            <Link to="/contact" className="btn-secondary px-7 py-3">
              Contact Studio
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
