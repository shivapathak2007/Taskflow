import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

let cachedClient = null;

/**
 * Returns a singleton Supabase admin client using backend-only credentials.
 */
export function getSupabaseClient() {
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) {
    const err = new Error(
      'Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env.'
    );
    err.statusCode = 503;
    throw err;
  }

  if (!cachedClient) {
    cachedClient = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  }

  return cachedClient;
}
