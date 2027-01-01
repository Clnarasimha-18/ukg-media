import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Film, Play, Calendar, X } from 'lucide-react';
import { api } from '../lib/api';
import { formatDate } from '../lib/utils';
import type { Category, MediaItem } from '../types';

export const VideosPage: React.FC = () => {
  const [videos, setVideos] = useState<MediaItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [activeVideo, setActiveVideo] = useState<MediaItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getPublicCategories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    api
      .getPublicMedia({ type: 'video', category_id: activeCategory })
      .then((res) => mounted && setVideos(res))
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, [activeCategory]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      <div>
        <p className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--brand-accent)]">Motion Portfolio</p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold text-white">Videos</h1>
        <p className="mt-3 max-w-xl text-sm sm:text-base text-[#9a9891]">
          Horizontal and vertical films with poster previews. Videos load only when you choose to play.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`rounded-full border px-4 py-1.5 text-xs font-medium cursor-pointer transition ${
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
            className={`rounded-full border px-4 py-1.5 text-xs font-medium cursor-pointer transition ${
              activeCategory === cat.id
                ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)] text-[#0a0a0c]'
                : 'border-white/12 bg-white/[0.03] text-[#c8c6be] hover:bg-white/[0.08]'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="aspect-video rounded-2xl bg-white/[0.04] animate-pulse" />
          ))}
        </div>
      ) : videos.length === 0 ? (
        <div className="glass-panel rounded-3xl p-14 text-center space-y-3">
          <Film className="h-9 w-9 text-white/25 mx-auto" />
          <h3 className="font-display text-lg font-semibold text-white">No published videos yet</h3>
          <p className="text-sm text-[#9a9891]">Upload vertical or horizontal videos from the Admin Dashboard to feature them here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
          {videos.map((vid) => {
            const isVertical = vid.aspect_format === 'vertical' || vid.aspect_format === 'portrait';
            return (
              <div
                key={vid.id}
                className="group glass-panel rounded-2xl overflow-hidden hover:border-[var(--brand-accent)]/40 transition"
              >
                <button
                  type="button"
                  onClick={() => setActiveVideo(vid)}
                  className={`relative block w-full overflow-hidden bg-[#0a0a0c] cursor-pointer ${
                    isVertical ? 'aspect-[9/14]' : 'aspect-video'
                  }`}
                >
                  {vid.thumbnail_url ? (
                    <img
                      src={vid.thumbnail_url}
                      alt={vid.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center bg-[#121216]">
                      <Film className="h-10 w-10 text-white/20" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/40 group-hover:bg-black/25 transition flex items-center justify-center">
                    <span className="flex h-14 w-14 items-center justify-center rounded-full border border-white/25 bg-black/55 backdrop-blur-md text-white group-hover:scale-110 transition">
                      <Play className="h-5 w-5 fill-current ml-0.5" />
                    </span>
                  </div>
                  <span className="absolute top-3 left-3 rounded-full bg-black/60 backdrop-blur-md px-2.5 py-0.5 font-mono-tech text-[10px] uppercase tracking-wider text-white/85">
                    {isVertical ? '9:16 Vertical' : '16:9 Horizontal'}
                  </span>
                </button>
                <div className="p-5 space-y-1.5">
                  {vid.category_name && (
                    <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[var(--brand-accent)]">
                      {vid.category_name}
                    </span>
                  )}
                  <h3 className="font-display text-lg font-semibold text-white">{vid.title}</h3>
                  {vid.subject_name && <p className="text-xs text-[#cfcdc5]">{vid.subject_name}</p>}
                  {vid.description && <p className="text-sm text-[#9a9891] line-clamp-2 pt-1">{vid.description}</p>}
                  {vid.shot_date && (
                    <p className="flex items-center gap-1.5 text-[11px] text-[#7a7870] pt-2">
                      <Calendar className="h-3 w-3" /> {formatDate(vid.shot_date)}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Video Player Modal */}
      <AnimatePresence>
        {activeVideo && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveVideo(null)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4 backdrop-blur-md"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl rounded-2xl border border-white/12 bg-[#0f0f13] overflow-hidden shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
                <h3 className="font-display font-semibold text-white truncate">{activeVideo.title}</h3>
                <button
                  type="button"
                  onClick={() => setActiveVideo(null)}
                  className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
                  aria-label="Close video player"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="bg-black flex items-center justify-center">
                <video
                  src={activeVideo.media_url}
                  poster={activeVideo.thumbnail_url || undefined}
                  controls
                  autoPlay
                  playsInline
                  preload="metadata"
                  className="max-h-[75vh] w-full object-contain"
                />
              </div>
              {activeVideo.description && (
                <div className="p-5 text-sm text-[#a5a39b]">{activeVideo.description}</div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
