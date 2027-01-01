import React from 'react';
import { useBranding } from '../contexts/BrandingContext';

interface BrandMarkProps {
  compact?: boolean;
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ compact = false, className = '' }) => {
  const { branding } = useBranding();

  if (branding.logo_url) {
    return (
      <span className={`inline-flex items-center gap-2.5 ${className}`}>
        <img
          src={branding.logo_url}
          alt={branding.brand_name}
          style={{
            height: `${Math.min(compact ? 32 : 52, Math.max(22, branding.logo_height_px || 36))}px`,
            objectFit: branding.logo_fit || 'contain',
          }}
          className="max-w-[180px] w-auto"
        />
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span
        className="w-2.5 h-2.5 rounded-full shrink-0"
        style={{ backgroundColor: 'var(--brand-accent)', boxShadow: '0 0 12px var(--brand-accent)' }}
        aria-hidden="true"
      />
      <span className="font-display font-bold tracking-[0.06em] uppercase text-[var(--brand-text)] text-base sm:text-lg leading-none">
        {branding.brand_name || 'UKG.MEDIA'}
      </span>
    </span>
  );
};
