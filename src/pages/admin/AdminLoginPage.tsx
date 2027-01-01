import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, ArrowLeft, Eye, EyeOff, Mail, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { BrandMark } from '../../components/BrandMark';

export const AdminLoginPage: React.FC = () => {
  const { login, sendPasswordReset, authMode } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/admin';

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<'signin' | 'forgot'>('signin');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(err.message || 'Invalid credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await sendPasswordReset(email.trim());
      setResetSent(true);
    } catch (err: any) {
      setError(err.message || 'Could not send reset link.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#070708] p-4 grain-overlay">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <BrandMark />
          </div>
          <p className="text-sm text-[#9a9891]">Private Creator & Business Dashboard</p>
        </div>

        {mode === 'signin' ? (
          <form onSubmit={handleSubmit} className="glass-panel rounded-3xl p-7 sm:p-8 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-sm font-medium text-white">
                <Lock className="h-4 w-4 text-[var(--brand-accent)]" />
                <span>Admin Sign In</span>
              </div>
              <span className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 font-mono-tech text-[10px] uppercase tracking-wider text-[#b5b3ac]">
                {authMode === 'supabase' ? 'Supabase Auth' : 'Local Auth'}
              </span>
            </div>

            {error && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/12 px-4 py-3 text-sm text-red-200" role="alert">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-[#b5b3ac] mb-1.5">
                Email Address
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your admin email"
                className="input-field"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="admin-password" className="block text-xs font-medium text-[#b5b3ac]">
                  Password
                </label>
                {authMode === 'supabase' && (
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setResetSent(false);
                      setMode('forgot');
                    }}
                    className="text-[11px] text-[var(--brand-accent)] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input-field pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8d8b84] hover:text-white"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting ? 'Signing in...' : 'Sign In to Dashboard'}
            </button>

            <p className="text-[11px] leading-relaxed text-[#7c7a74] text-center">
              {authMode === 'supabase'
                ? 'Verified via Supabase Auth (getUser) and protected by PostgreSQL Row Level Security + public.admin_users.'
                : 'Sessions are verified on the server with HttpOnly cookies. Configure VITE_DATA_PROVIDER=supabase to switch to Supabase Auth.'}
            </p>
          </form>
        ) : (
          <form onSubmit={handleForgot} className="glass-panel rounded-3xl p-7 sm:p-8 space-y-5">
            <div className="flex items-center gap-2.5 text-sm font-medium text-white">
              <Mail className="h-4 w-4 text-[var(--brand-accent)]" />
              <span>Reset Password</span>
            </div>

            {error && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/12 px-4 py-3 text-sm text-red-200" role="alert">
                {error}
              </div>
            )}

            {resetSent ? (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-sm text-emerald-100 flex items-start gap-2.5">
                <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400 shrink-0 mt-0.5" />
                <span>If an account exists for {email}, a password recovery link has been sent.</span>
              </div>
            ) : (
              <div>
                <label htmlFor="reset-email" className="block text-xs font-medium text-[#b5b3ac] mb-1.5">
                  Admin Email Address
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@yourdomain.com"
                  className="input-field"
                />
              </div>
            )}

            {!resetSent && (
              <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                {submitting ? 'Sending...' : 'Send Recovery Link'}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setError('');
                setMode('signin');
              }}
              className="btn-secondary w-full py-2.5 text-xs"
            >
              Back to Sign In
            </button>
          </form>
        )}

        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-[#9a9891] hover:text-white transition">
            <ArrowLeft className="h-3.5 w-3.5" /> Return to public website
          </Link>
        </div>
      </div>
    </div>
  );
};
