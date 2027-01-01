import React, { useEffect, useState } from 'react';
import { Clapperboard, ExternalLink, Eye, Heart, MessageCircle, Instagram } from 'lucide-react';
import { api } from '../lib/api';
import { formatCompactNumber, formatDate } from '../lib/utils';
import { MetricSourceBadge } from '../components/StatusBadge';
import type { Category, ReelItem } from '../types';

export const ReelsPage: React.FC = () => {
  const [reels, setReels] = useState<ReelItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getPublicCategories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    api
      .getPublicReels({ category_id: activeCategory })
      .then((res) => mounted && setReels(res))
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, [activeCategory]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      <div>
        <p className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--brand-accent)]">Vertical Stories</p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold text-white">Instagram Reels</h1>
        <p className="mt-3 max-w-2xl text-sm sm:text-base text-[#9a9891]">
          Short-form edits crafted for rhythm, retention, and visual impact. Where figures are shown, their source is explicitly labelled.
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
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="aspect-[9/15] rounded-2xl bg-white/[0.04] animate-pulse" />
          ))}
        </div>
      ) : reels.length === 0 ? (
        <div className="glass-panel rounded-3xl p-14 text-center space-y-3">
          <Clapperboard className="h-9 w-9 text-white/25 mx-auto" />
          <h3 className="font-display text-lg font-semibold text-white">No published Reels yet</h3>
          <p className="text-sm text-[#9a9891]">Add Instagram Reel links and thumbnails in the Admin Dashboard to showcase them here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {reels.map((reel) => {
            const hasMetrics =
              reel.views !== null || reel.likes !== null || reel.comments !== null;
            return (
              <div
                key={reel.id}
                className="group glass-panel rounded-2xl overflow-hidden flex flex-col justify-between hover:border-[var(--brand-accent)]/40 transition"
              >
                <a
                  href={reel.instagram_url}
                  target="_blank"
                  rel="noreferrer"
                  className="relative aspect-[9/13] overflow-hidden bg-[#101014]"
                >
                  {reel.thumbnail_url ? (
                    <img
                      src={reel.thumbnail_url}
                      alt={reel.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="h-full w-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#191922] to-[#0b0b0d]">
                      <Instagram className="h-8 w-8 text-white/25" />
                      <span className="text-xs text-white/35">Open on Instagram</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/25" />
                  <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/60 backdrop-blur-md px-2.5 py-1 text-[10px] font-medium text-white">
                    <ExternalLink className="h-3 w-3" /> Reel
                  </span>
                </a>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    {reel.category_name && (
                      <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[var(--brand-accent)]">
                        {reel.category_name}
                      </span>
                    )}
                    <h3 className="mt-1 font-display text-base font-semibold text-white">{reel.title}</h3>
                    {reel.description && (
                      <p className="mt-1 text-xs leading-relaxed text-[#9a9891] line-clamp-2">{reel.description}</p>
                    )}
                  </div>

                  {hasMetrics && (
                    <div className="space-y-2 border-t border-white/[0.08] pt-3">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#d4d2cb]">
                        {reel.views !== null && (
                          <span className="inline-flex items-center gap-1"><Eye className="h-3 w-3 text-[var(--brand-accent)]" /> {formatCompactNumber(reel.views)}</span>
                        )}
                        {reel.likes !== null && (
                          <span className="inline-flex items-center gap-1"><Heart className="h-3 w-3 text-[var(--brand-accent)]" /> {formatCompactNumber(reel.likes)}</span>
                        )}
                        {reel.comments !== null && (
                          <span className="inline-flex items-center gap-1"><MessageCircle className="h-3 w-3 text-[var(--brand-accent)]" /> {formatCompactNumber(reel.comments)}</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <MetricSourceBadge source={reel.metric_source} />
                        {reel.metrics_updated_at && (
                          <span className="text-[10px] text-[#706e67]">{formatDate(reel.metrics_updated_at)}</span>
                        )}
                      </div>
                    </div>
                  )}

                  <a
                    href={reel.instagram_url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary w-full py-2 text-xs"
                  >
                    Open on Instagram <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
