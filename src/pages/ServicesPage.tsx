import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Clock } from 'lucide-react';
import { useBranding } from '../contexts/BrandingContext';
import { api } from '../lib/api';
import { formatCurrency } from '../lib/utils';
import type { ServiceItem } from '../types';

export const ServicesPage: React.FC = () => {
  const { branding } = useBranding();
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getPublicServices()
      .then(setServices)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12">
      <div className="max-w-2xl">
        <p className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--brand-accent)]">Offerings</p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold text-white">Services & Pricing</h1>
        <p className="mt-3 text-sm sm:text-base text-[#9a9891]">
          Choose from photography, videography, and short-form Reel creation packages. Services without a listed rate are custom-quoted based on location, duration, and deliverables.
        </p>
      </div>

      {loading ? (
        <div className="space-y-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-52 rounded-3xl bg-white/[0.04] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {services.map((svc) => {
            const discountedPrice =
              svc.base_price !== null && svc.discount_percent > 0
                ? Math.round(svc.base_price * (1 - svc.discount_percent / 100) * 100) / 100
                : svc.base_price;

            return (
              <section
                key={svc.id}
                className="glass-panel rounded-3xl overflow-hidden border border-white/[0.09] p-6 sm:p-8 space-y-6"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                  <div className="flex flex-col sm:flex-row gap-5 flex-1">
                    {svc.cover_image_url && (
                      <img
                        src={svc.cover_image_url}
                        alt={svc.name}
                        loading="lazy"
                        className="h-32 w-full sm:w-44 rounded-2xl object-cover shrink-0 border border-white/10"
                      />
                    )}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">{svc.name}</h2>
                        {!svc.is_available && (
                          <span className="rounded-full border border-amber-500/30 bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                            Limited Availability
                          </span>
                        )}
                        {svc.discount_percent > 0 && svc.show_price && (
                          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                            {svc.discount_percent}% Off
                          </span>
                        )}
                      </div>
                      <p className="max-w-2xl text-sm leading-relaxed text-[#9a9891]">{svc.description}</p>
                    </div>
                  </div>

                  <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
                    <div className="text-left lg:text-right">
                      <p className="font-mono-tech text-[11px] uppercase tracking-widest text-[#8d8b84]">Starting At</p>
                      {svc.show_price && svc.base_price !== null ? (
                        <div className="flex items-baseline gap-2 lg:justify-end">
                          <span className="font-display text-2xl font-bold text-white">
                            {formatCurrency(discountedPrice, branding.currency_symbol)}
                          </span>
                          {svc.discount_percent > 0 && (
                            <span className="text-sm text-[#78766e] line-through">
                              {formatCurrency(svc.base_price, branding.currency_symbol)}
                            </span>
                          )}
                        </div>
                      ) : (
                        <p className="font-display text-lg font-semibold text-[var(--brand-accent)]">Contact for Pricing</p>
                      )}
                    </div>
                    <Link to={`/book?service=${encodeURIComponent(svc.id)}`} className="btn-primary text-xs px-5 py-2.5">
                      Request Booking <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                {/* Packages */}
                {svc.packages && svc.packages.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-white/[0.08] pt-6">
                    {svc.packages.map((pkg) => (
                      <div
                        key={pkg.id}
                        className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                          pkg.tier === 'Standard'
                            ? 'border-[var(--brand-accent)]/40 bg-[var(--brand-accent)]/[0.04]'
                            : 'border-white/[0.08] bg-white/[0.02]'
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display text-base font-semibold text-white">{pkg.name || pkg.tier}</h3>
                            {pkg.tier === 'Standard' && (
                              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--brand-accent)]">
                                Popular
                              </span>
                            )}
                          </div>
                          <p className="font-display text-xl font-bold text-white">
                            {pkg.show_price && pkg.price !== null
                              ? formatCurrency(pkg.price, branding.currency_symbol)
                              : 'Contact for Pricing'}
                          </p>
                          <ul className="space-y-2 text-xs text-[#c2c0b8]">
                            {pkg.features.map((feat, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <Check className="h-3.5 w-3.5 text-[var(--brand-accent)] shrink-0 mt-0.5" />
                                <span>{feat}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="space-y-3 pt-2 border-t border-white/[0.07]">
                          {pkg.delivery_time && (
                            <p className="flex items-center gap-1.5 text-[11px] text-[#8d8b84]">
                              <Clock className="h-3 w-3" /> Est. delivery: {pkg.delivery_time}
                            </p>
                          )}
                          <Link
                            to={`/book?service=${encodeURIComponent(svc.id)}&package=${encodeURIComponent(pkg.name || pkg.tier)}`}
                            className="btn-secondary w-full py-2 text-xs"
                          >
                            Select {pkg.name || pkg.tier}
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
