import { createClient } from '@supabase/supabase-js';

/**
 * Verifies a Supabase Bearer JWT on the backend using supabase.auth.getUser(token)
 * and confirms the user exists in public.admin_users.
 * Never trusts client-supplied claims or user_metadata.
 */
export async function verifySupabaseAdminRequest(req) {
  const url = process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;

  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;

  const sb = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userErr } = await sb.auth.getUser(token);
  if (userErr || !userData?.user) return null;

  const { data: adminRow, error: adminErr } = await sb
    .from('admin_users')
    .select('user_id, email, name, role')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (adminErr || !adminRow) return null;

  return {
    id: adminRow.user_id,
    email: adminRow.email || userData.user.email,
    name: adminRow.name || 'Creator Admin',
    role: adminRow.role || 'admin',
  };
}
