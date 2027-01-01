import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, MapPin, Calendar, Search, X, Camera } from 'lucide-react';
import { api } from '../lib/api';
import { formatDate } from '../lib/utils';
import type { Category, MediaItem } from '../types';

export const PhotographyPage: React.FC = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [photos, setPhotos] = useState<MediaItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    api.getPublicCategories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getPublicMedia({
        type: 'photo',
        category_id: activeCategory,
        search: search.trim() || undefined,
      })
      .then((data) => active && setPhotos(data))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [activeCategory, search]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') setLightboxIdx((i) => (i === null ? null : (i + 1) % photos.length));
      if (e.key === 'ArrowLeft') setLightboxIdx((i) => (i === null ? null : (i - 1 + photos.length) % photos.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, photos.length]);

  const currentPhoto = lightboxIdx !== null ? photos[lightboxIdx] : null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--brand-accent)]">Portfolio</p>
          <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold text-white">Photography</h1>
          <p className="mt-3 max-w-xl text-sm sm:text-base text-[#9a9891]">
            Filter by category, search by car, bike, or event name, and click any frame to inspect full-screen details.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-[#8d8b84] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search shoots, cars, locations..."
            className="input-field pl-10"
            aria-label="Search photography gallery"
          />
        </div>
      </div>

      {/* Dynamic Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`rounded-full border px-4 py-1.5 text-xs font-medium transition cursor-pointer ${
            activeCategory === 'all'
              ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)] text-[#0a0a0c]'
              : 'border-white/12 bg-white/[0.03] text-[#c8c6be] hover:bg-white/[0.08]'
          }`}
        >
          All
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setActiveCategory(cat.id)}
            className={`rounded-full border px-4 py-1.5 text-xs font-medium transition cursor-pointer ${
              activeCategory === cat.id
                ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)] text-[#0a0a0c]'
                : 'border-white/12 bg-white/[0.03] text-[#c8c6be] hover:bg-white/[0.08]'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Masonry / Grid Gallery */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="aspect-[4/3] rounded-2xl bg-white/[0.04] animate-pulse" />
          ))}
        </div>
      ) : photos.length === 0 ? (
        <div className="glass-panel rounded-3xl p-14 text-center space-y-3">
          <Camera className="h-9 w-9 text-white/25 mx-auto" />
          <h3 className="font-display text-lg font-semibold text-white">No published photos found</h3>
          <p className="text-sm text-[#9a9891]">
            {search || activeCategory !== 'all'
              ? 'Try clearing your filter or search term.'
              : 'Photos uploaded and published in the admin dashboard will appear here automatically.'}
          </p>
        </div>
      ) : (
        <div className="columns-1 sm:columns-2 lg:columns-3 gap-5 space-y-5">
          {photos.map((photo, idx) => (
            <motion.button
              key={photo.id}
              type="button"
              onClick={() => setLightboxIdx(idx)}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(idx * 0.04, 0.3) }}
              className="group relative block w-full break-inside-avoid overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111114] text-left cursor-zoom-in"
            >
              <img
                src={photo.thumbnail_url || photo.media_url}
                alt={photo.title}
                loading="lazy"
                className="w-full h-auto object-cover transition duration-500 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition duration-300 flex flex-col justify-end p-4 sm:p-5">
                {photo.category_name && (
                  <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[var(--brand-accent)]">
                    {photo.category_name}
                  </span>
                )}
                <p className="mt-1 font-display text-base font-semibold text-white">{photo.title}</p>
                {photo.subject_name && <p className="text-xs text-[#cfcdc5]">{photo.subject_name}</p>}
              </div>
            </motion.button>
          ))}
        </div>
      )}

      {/* Full-Screen Lightbox */}
      <AnimatePresence>
        {currentPhoto && lightboxIdx !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 backdrop-blur-md p-4 sm:p-8"
            onClick={() => setLightboxIdx(null)}
            role="dialog"
            aria-modal="true"
            aria-label={currentPhoto.title}
          >
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              className="absolute top-4 right-4 z-10 rounded-full border border-white/15 bg-black/60 p-2.5 text-white hover:bg-white/15"
              aria-label="Close lightbox"
            >
              <X className="h-5 w-5" />
            </button>

            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIdx((lightboxIdx - 1 + photos.length) % photos.length);
                  }}
                  className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-10 rounded-full border border-white/15 bg-black/60 p-2.5 text-white hover:bg-white/15"
                  aria-label="Previous photo"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIdx((lightboxIdx + 1) % photos.length);
                  }}
                  className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-10 rounded-full border border-white/15 bg-black/60 p-2.5 text-white hover:bg-white/15"
                  aria-label="Next photo"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            <div
              className="flex flex-col lg:flex-row max-w-6xl w-full max-h-[88vh] items-center gap-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex-1 flex items-center justify-center min-h-0 max-h-[70vh] lg:max-h-[82vh]">
                <img
                  src={currentPhoto.media_url}
                  alt={currentPhoto.title}
                  className="max-h-[70vh] lg:max-h-[82vh] max-w-full rounded-xl object-contain shadow-2xl"
                />
              </div>

              <div className="w-full lg:w-80 shrink-0 rounded-2xl border border-white/10 bg-[#101014]/95 p-6 space-y-4">
                {currentPhoto.category_name && (
                  <span className="font-mono-tech text-[11px] uppercase tracking-widest text-[var(--brand-accent)]">
                    {currentPhoto.category_name}
                  </span>
                )}
                <h2 className="font-display text-2xl font-bold text-white">{currentPhoto.title}</h2>
                {currentPhoto.subject_name && (
                  <p className="text-sm font-medium text-[#d4d2cb]">{currentPhoto.subject_name}</p>
                )}
                {currentPhoto.description && (
                  <p className="text-sm leading-relaxed text-[#9a9891]">{currentPhoto.description}</p>
                )}
                <div className="border-t border-white/10 pt-4 space-y-2 text-xs text-[#a7a59d]">
                  {currentPhoto.location && (
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-[var(--brand-accent)]" />
                      <span>{currentPhoto.location}</span>
                    </div>
                  )}
                  {currentPhoto.shot_date && (
                    <div className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 text-[var(--brand-accent)]" />
                      <span>{formatDate(currentPhoto.shot_date)}</span>
                    </div>
                  )}
                </div>
                <p className="font-mono-tech text-[11px] text-[#6d6b65] pt-1">
                  {lightboxIdx + 1} / {photos.length} • Use arrow keys
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
