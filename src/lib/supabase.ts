import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
// Prefer Supabase publishable keys; keep legacy anon key as compatibility fallback.
const publicKey =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined);
const provider = ((import.meta.env.VITE_DATA_PROVIDER as string | undefined) || 'local').toLowerCase();

export const isSupabaseConfigured = Boolean(url && publicKey);
export const isSupabaseMode = Boolean(provider === 'supabase' && isSupabaseConfigured);

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseMode || !url || !publicKey) return null;
  if (!client) {
    client = createClient(url, publicKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}

export function requireSupabaseClient(): SupabaseClient {
  const sb = getSupabaseClient();
  if (!sb) {
    throw new Error(
      'Supabase Auth is not configured. Set VITE_DATA_PROVIDER=supabase, VITE_SUPABASE_URL, and VITE_SUPABASE_PUBLISHABLE_KEY in your .env file.'
    );
  }
  return sb;
}
