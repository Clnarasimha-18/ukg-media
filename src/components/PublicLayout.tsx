import React, { useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Instagram, Youtube, Mail, Phone, Menu, X, ArrowUpRight, MapPin, LayoutDashboard } from 'lucide-react';
import { useBranding } from '../contexts/BrandingContext';
import { useAuth } from '../contexts/AuthContext';
import { BrandMark } from './BrandMark';

const NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/photography', label: 'Photography' },
  { to: '/videos', label: 'Videos' },
  { to: '/reels', label: 'Instagram Reels' },
  { to: '/profile', label: 'Profile' },
  { to: '/services', label: 'Services & Pricing' },
  { to: '/contact', label: 'Contact' },
];

export const PublicLayout: React.FC = () => {
  const { branding } = useBranding();
  const { user, isAdmin } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const brandClickCount = useRef(0);
  const brandClickTimer = useRef<number | null>(null);

  // Hidden private trigger: clicking the brand name 3 times within 1.2s opens Admin Login
  const handleSecretBrandClick = (e: React.MouseEvent) => {
    brandClickCount.current += 1;
    if (brandClickTimer.current) {
      window.clearTimeout(brandClickTimer.current);
    }
    if (brandClickCount.current >= 3) {
      e.preventDefault();
      brandClickCount.current = 0;
      brandClickTimer.current = null;
      navigate(user && isAdmin ? '/admin' : '/admin/login');
      return;
    }
    brandClickTimer.current = window.setTimeout(() => {
      brandClickCount.current = 0;
      brandClickTimer.current = null;
    }, 1200);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--brand-primary)] text-[var(--brand-text)] grain-overlay">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-[var(--brand-primary)]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 sm:h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            onClick={handleSecretBrandClick}
            className="shrink-0 select-none focus-visible:outline-none"
            aria-label={branding.brand_name}
          >
            <BrandMark compact />
          </Link>

          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-3 py-2 text-[13px] font-medium rounded-full transition-colors whitespace-nowrap ${
                    isActive
                      ? 'text-[var(--brand-accent)] bg-white/[0.05]'
                      : 'text-[#b5b3ac] hover:text-white hover:bg-white/[0.04]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-2.5">
            {user && isAdmin && (
              <Link to="/admin" className="btn-secondary text-[13px] px-4 py-2 whitespace-nowrap">
                <LayoutDashboard className="h-3.5 w-3.5 text-[var(--brand-accent)]" />
                Dashboard
              </Link>
            )}
            <Link to="/book" className="btn-primary text-[13px] px-5 py-2 whitespace-nowrap">
              Book Now
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="lg:hidden rounded-xl border border-white/10 bg-white/5 p-2 text-white hover:bg-white/10"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {menuOpen && (
            <motion.nav
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="lg:hidden overflow-hidden border-t border-white/10 bg-[#0b0b0e]"
              aria-label="Mobile navigation"
            >
              <div className="flex flex-col p-4 space-y-1">
                {NAV_LINKS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `rounded-xl px-4 py-3 text-sm font-medium transition ${
                        isActive ? 'bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'text-[#d4d2cb] hover:bg-white/5'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
                <div className="flex flex-col gap-2 pt-3">
                  {user && isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setMenuOpen(false)}
                      className="btn-secondary w-full py-3"
                    >
                      <LayoutDashboard className="h-4 w-4 text-[var(--brand-accent)]" /> Dashboard
                    </Link>
                  )}
                  <Link
                    to="/book"
                    onClick={() => setMenuOpen(false)}
                    className="btn-primary w-full py-3"
                  >
                    Book Now <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      {/* Main Content with Subtle Route Transition */}
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] bg-[#050506]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
            <div className="lg:col-span-2 space-y-4">
              <span onClick={handleSecretBrandClick} className="inline-block select-none">
                <BrandMark />
              </span>
              <p className="max-w-md text-sm leading-relaxed text-[#9a9891]">
                {branding.description || branding.tagline}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {branding.instagram_url && (
                  <a
                    href={branding.instagram_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#d4d2cb] hover:border-[var(--brand-accent)] hover:text-[var(--brand-accent)] transition"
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
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#d4d2cb] hover:border-[var(--brand-accent)] hover:text-[var(--brand-accent)] transition"
                    aria-label="YouTube"
                  >
                    <Youtube className="h-4 w-4" />
                  </a>
                )}
                {branding.email && (
                  <a
                    href={`mailto:${branding.email}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#d4d2cb] hover:border-[var(--brand-accent)] hover:text-[var(--brand-accent)] transition"
                    aria-label="Email"
                  >
                    <Mail className="h-4 w-4" />
                  </a>
                )}
              </div>
            </div>

            <div>
              <h4 className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-[#9a9891] mb-4">
                Portfolio
              </h4>
              <ul className="space-y-2.5 text-sm text-[#c8c6be]">
                <li><Link to="/photography" className="hover:text-[var(--brand-accent)] transition">Photography</Link></li>
                <li><Link to="/videos" className="hover:text-[var(--brand-accent)] transition">Videos</Link></li>
                <li><Link to="/reels" className="hover:text-[var(--brand-accent)] transition">Instagram Reels</Link></li>
                <li><Link to="/services" className="hover:text-[var(--brand-accent)] transition">Services & Pricing</Link></li>
                <li><Link to="/book" className="hover:text-[var(--brand-accent)] transition">Book a Session</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-[#9a9891] mb-4">
                Contact
              </h4>
              <ul className="space-y-2.5 text-sm text-[#c8c6be]">
                {branding.email && (
                  <li className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-[var(--brand-accent)] shrink-0" />
                    <a href={`mailto:${branding.email}`} className="hover:text-white truncate">{branding.email}</a>
                  </li>
                )}
                {branding.phone && (
                  <li className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-[var(--brand-accent)] shrink-0" />
                    <a href={`tel:${branding.phone}`} className="hover:text-white">{branding.phone}</a>
                  </li>
                )}
                {branding.location && (
                  <li className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-[var(--brand-accent)] shrink-0" />
                    <span>{branding.location}</span>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-white/[0.07] pt-6 text-xs text-[#7c7a74]">
            <p>© {new Date().getFullYear()} {branding.brand_name}. Photography & visual storytelling.</p>
            <p>{branding.tagline || 'Photography, Videography & Reels'}</p>
          </div>
        </div>
      </footer>
    </div>
  );
};
