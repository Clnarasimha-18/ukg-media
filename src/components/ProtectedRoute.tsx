import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert, LogOut, ArrowLeft } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAdmin, authError, loading, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070708] text-[#9a9891]">
        <div className="flex items-center gap-3 text-sm">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--brand-accent)] animate-pulse" />
          Verifying secure session...
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  // Authenticated user who is NOT in public.admin_users (prevents horizontal privilege escalation).
  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070708] p-4">
        <div className="glass-panel max-w-md w-full rounded-3xl p-8 text-center space-y-5 border border-red-500/25">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-white">Admin Access Required</h1>
            <p className="text-sm leading-relaxed text-[#9a9891]">
              {authError ||
                `Signed in as ${user.email}, but this account is not listed in public.admin_users.`}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row justify-center gap-2.5 pt-2">
            <button type="button" onClick={() => logout()} className="btn-danger">
              <LogOut className="h-4 w-4" /> Sign Out
            </button>
            <Link to="/" className="btn-secondary">
              <ArrowLeft className="h-4 w-4" /> Public Site
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
