import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { BrandMark } from '../../components/BrandMark';

export const AdminResetPasswordPage: React.FC = () => {
  const { updatePassword, authMode } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await updatePassword(password);
      setDone(true);
      setTimeout(() => navigate('/admin', { replace: true }), 1500);
    } catch (err: any) {
      setError(err.message || 'Could not update password. Try requesting a fresh recovery link.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#070708] p-4 grain-overlay">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <BrandMark />
        </div>

        <form onSubmit={handleSubmit} className="glass-panel rounded-3xl p-8 space-y-5">
          <div className="flex items-center gap-2.5 text-sm font-medium text-white">
            <KeyRound className="h-4 w-4 text-[var(--brand-accent)]" />
            <span>Set New Password</span>
          </div>

          {authMode !== 'supabase' && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
              Password recovery links require Supabase Auth mode (`VITE_DATA_PROVIDER=supabase`).
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/12 px-4 py-3 text-sm text-red-200" role="alert">
              {error}
            </div>
          )}

          {done ? (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-sm text-emerald-100 flex items-center gap-2.5">
              <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400 shrink-0" />
              <span>Password updated! Redirecting to dashboard...</span>
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="new-pw" className="block text-xs font-medium text-[#b5b3ac] mb-1.5">New Password</label>
                <input
                  id="new-pw"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field"
                  placeholder="At least 8 characters"
                />
              </div>
              <div>
                <label htmlFor="confirm-pw" className="block text-xs font-medium text-[#b5b3ac] mb-1.5">Confirm Password</label>
                <input
                  id="confirm-pw"
                  type="password"
                  required
                  minLength={8}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="input-field"
                  placeholder="Repeat password"
                />
              </div>
              <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                {submitting ? 'Updating...' : 'Update Password'}
              </button>
            </>
          )}

          <div className="text-center pt-1">
            <Link to="/admin/login" className="text-xs text-[#9a9891] hover:text-white">
              Back to Sign In
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};
