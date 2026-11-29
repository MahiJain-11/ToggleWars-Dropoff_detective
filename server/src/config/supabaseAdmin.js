import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

let cachedClient = null;

/**
 * Returns the backend-only Supabase client authenticated with SUPABASE_SERVICE_ROLE_KEY.
 * Returns null if Supabase credentials are not configured yet.
 */
export function getSupabaseAdmin() {
  if (!env.hasSupabase) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
  }
  return cachedClient;
}
