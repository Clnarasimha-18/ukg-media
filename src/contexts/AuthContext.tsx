import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { getSupabaseClient, isSupabaseMode } from '../lib/supabase';
import type { AdminUser } from '../types';

export type AuthMode = 'supabase' | 'local';

interface AuthContextValue {
  user: AdminUser | null;
  isAdmin: boolean;
  authMode: AuthMode;
  authError: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isAdmin: false,
  authMode: isSupabaseMode ? 'supabase' : 'local',
  authError: null,
  loading: true,
  login: async () => {},
  logout: async () => {},
  refreshUser: async () => {},
  sendPasswordReset: async () => {},
  updatePassword: async () => {},
});

/**
 * Resolves whether the server-verified Supabase auth user exists in public.admin_users.
 * Never trusts user_metadata for authorization (user_metadata is user-editable).
 */
async function resolveSupabaseAdminProfile(userId: string, email: string): Promise<{
  user: AdminUser;
  isAdmin: boolean;
  error: string | null;
}> {
  const sb = getSupabaseClient();
  if (!sb) {
    return {
      user: { id: userId, email, name: email.split('@')[0] || 'User', role: 'user' },
      isAdmin: false,
      error: 'Supabase client is unavailable.',
    };
  }

  const { data, error } = await sb
    .from('admin_users')
    .select('user_id, email, name, role')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    return {
      user: { id: userId, email, name: email.split('@')[0] || 'User', role: 'user' },
      isAdmin: false,
      error: `Could not verify admin role: ${error.message}`,
    };
  }

  if (!data) {
    return {
      user: { id: userId, email, name: email.split('@')[0] || 'User', role: 'unauthorized' },
      isAdmin: false,
      error: 'Your account is signed in, but is not authorized as an admin in public.admin_users.',
    };
  }

  return {
    user: {
      id: data.user_id,
      email: data.email || email,
      name: data.name || 'Creator Admin',
      role: data.role || 'admin',
    },
    isAdmin: true,
    error: null,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const authMode: AuthMode = isSupabaseMode ? 'supabase' : 'local';
  const [user, setUser] = useState<AdminUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    if (isSupabaseMode) {
      const sb = getSupabaseClient();
      if (!sb) {
        setUser(null);
        setIsAdmin(false);
        setLoading(false);
        return;
      }
      try {
        // Always verify authenticity with Supabase Auth server via getUser() (never trust getSession() alone).
        const { data, error } = await sb.auth.getUser();
        if (error || !data.user) {
          setUser(null);
          setIsAdmin(false);
          setAuthError(null);
          return;
        }
        const profile = await resolveSupabaseAdminProfile(data.user.id, data.user.email || '');
        setUser(profile.user);
        setIsAdmin(profile.isAdmin);
        setAuthError(profile.error);
      } catch {
        setUser(null);
        setIsAdmin(false);
      } finally {
        setLoading(false);
      }
      return;
    }

    // Local persistent backend mode (HttpOnly cookie session)
    try {
      const res = await api.me();
      setUser(res.user);
      setIsAdmin(Boolean(res.user));
      setAuthError(null);
    } catch {
      setUser(null);
      setIsAdmin(false);
      setAuthError(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();

    if (!isSupabaseMode) return;
    const sb = getSupabaseClient();
    if (!sb) return;

    const { data: subscription } = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session?.user) {
        setUser(null);
        setIsAdmin(false);
        setAuthError(null);
        setLoading(false);
        return;
      }
      // Defer DB query outside the auth callback to avoid lock contention in supabase-js.
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        setTimeout(() => {
          resolveSupabaseAdminProfile(session.user.id, session.user.email || '')
            .then((profile) => {
              setUser(profile.user);
              setIsAdmin(profile.isAdmin);
              setAuthError(profile.error);
            })
            .finally(() => setLoading(false));
        }, 0);
      }
    });

    return () => {
      subscription.subscription.unsubscribe();
    };
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    if (isSupabaseMode) {
      const sb = getSupabaseClient();
      if (!sb) throw new Error('Supabase client is not configured.');
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error || !data.user) {
        throw new Error(error?.message || 'Invalid email or password.');
      }
      const profile = await resolveSupabaseAdminProfile(data.user.id, data.user.email || email);
      if (!profile.isAdmin) {
        await sb.auth.signOut().catch(() => {});
        throw new Error(profile.error || 'Access denied: account is not an authorized admin.');
      }
      setUser(profile.user);
      setIsAdmin(true);
      return;
    }

    const res = await api.login(email, password);
    setUser(res.user);
    setIsAdmin(true);
  }, []);

  const logout = useCallback(async () => {
    if (isSupabaseMode) {
      const sb = getSupabaseClient();
      if (sb) await sb.auth.signOut().catch(() => {});
    } else {
      await api.logout().catch(() => {});
    }
    setUser(null);
    setIsAdmin(false);
    setAuthError(null);
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!isSupabaseMode) {
      throw new Error('Password reset emails require Supabase Auth mode (VITE_DATA_PROVIDER=supabase).');
    }
    const sb = getSupabaseClient();
    if (!sb) throw new Error('Supabase client is not configured.');
    const redirectTo = `${window.location.origin}/admin/reset-password`;
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw new Error(error.message);
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    if (!isSupabaseMode) {
      throw new Error('Use Website Settings → Admin Account Security to update your local password.');
    }
    const sb = getSupabaseClient();
    if (!sb) throw new Error('Supabase client is not configured.');
    const { error } = await sb.auth.updateUser({ password: newPassword });
    if (error) throw new Error(error.message);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAdmin,
        authMode,
        authError,
        loading,
        login,
        logout,
        refreshUser,
        sendPasswordReset,
        updatePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
