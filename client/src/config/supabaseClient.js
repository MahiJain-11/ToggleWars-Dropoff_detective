import { createClient } from '@supabase/supabase-js';
import { clientEnv } from './env.js';

let cachedSupabase = null;

export function getSupabaseClient() {
  if (!clientEnv.hasSupabaseAuth) {
    return null;
  }
  if (!cachedSupabase) {
    cachedSupabase = createClient(clientEnv.supabaseUrl, clientEnv.supabaseAnonKey);
  }
  return cachedSupabase;
}
