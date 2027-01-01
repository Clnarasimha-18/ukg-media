import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { SiteBranding } from '../types';

const DEFAULT_BRANDING: SiteBranding = {
  id: 1,
  brand_name: 'UKG.MEDIA',
  creator_name: 'UKG',
  tagline: 'Photography, Videography & Reels',
  description: 'Cinematic photography, videography, and Instagram Reel creation.',
  logo_url: null,
  logo_height_px: 36,
  logo_fit: 'contain',
  favicon_url: null,
  primary_color: '#070708',
  secondary_color: '#141418',
  accent_color: '#d49b3e',
  hero_title: 'Cinema in your pocket. Stories built to stop the scroll.',
  hero_subtitle: 'Flagship photography, videography, and bespoke Instagram Reels.',
  hero_image_url: null,
  about_photo_url: null,
  about_intro: '',
  about_approach: '',
  about_workflow: '',
  email: '',
  phone: '',
  whatsapp_number: '',
  location: '',
  instagram_url: '',
  youtube_url: '',
  twitter_url: '',
  facebook_url: '',
  currency_symbol: '₹',
  is_published: true,
  updated_at: '',
  published_at: null,
};

interface BrandingContextValue {
  branding: SiteBranding;
  loading: boolean;
  refreshBranding: () => Promise<void>;
  applyPreviewBranding: (next: Partial<SiteBranding> | null) => void;
}

const BrandingContext = createContext<BrandingContextValue>({
  branding: DEFAULT_BRANDING,
  loading: true,
  refreshBranding: async () => {},
  applyPreviewBranding: () => {},
});

function setMetaContent(selector: string, attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function applyBrandToDocument(b: SiteBranding) {
  const root = document.documentElement;
  if (b.primary_color) root.style.setProperty('--brand-primary', b.primary_color);
  if (b.secondary_color) root.style.setProperty('--brand-secondary', b.secondary_color);
  if (b.accent_color) root.style.setProperty('--brand-accent', b.accent_color);
  if (b.brand_name) {
    const title = `${b.brand_name} — ${b.tagline || 'Creator Portfolio'}`;
    document.title = title;
    setMetaContent("meta[property='og:title']", 'property', 'og:title', title);
  }
  const desc = b.description || b.tagline || '';
  if (desc) {
    setMetaContent("meta[name='description']", 'name', 'description', desc);
    setMetaContent("meta[property='og:description']", 'property', 'og:description', desc);
  }
  if (b.favicon_url) {
    let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = b.favicon_url;
  }
}

export const BrandingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [savedBranding, setSavedBranding] = useState<SiteBranding>(DEFAULT_BRANDING);
  const [previewOverride, setPreviewOverride] = useState<Partial<SiteBranding> | null>(null);
  const [loading, setLoading] = useState(true);

  const branding = previewOverride ? { ...savedBranding, ...previewOverride } : savedBranding;

  const refreshBranding = useCallback(async () => {
    try {
      const data = await api.getPublicBranding();
      if (data) {
        setSavedBranding(data);
        applyBrandToDocument(data);
      }
    } catch {
      // Keep defaults on transient network error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBranding();
  }, [refreshBranding]);

  useEffect(() => {
    applyBrandToDocument(branding);
  }, [branding.primary_color, branding.secondary_color, branding.accent_color, branding.brand_name, branding.favicon_url]);

  const applyPreviewBranding = useCallback((next: Partial<SiteBranding> | null) => {
    setPreviewOverride(next);
  }, []);

  return (
    <BrandingContext.Provider value={{ branding, loading, refreshBranding, applyPreviewBranding }}>
      {children}
    </BrandingContext.Provider>
  );
};

export const useBranding = () => useContext(BrandingContext);
