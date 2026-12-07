import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabaseAuthEnabled = Boolean(process.env.NEXT_PUBLIC_FIXORA_CLOUD_AUTH === 'true' && url && key?.startsWith('sb_publishable_'));

let client: SupabaseClient | undefined;

export function getSupabaseBrowserClient() {
  if (!supabaseAuthEnabled || !url || !key) return null;
  client ??= createClient(url, key);
  return client;
}

export function createSupabaseLoginClient() {
  if (!supabaseAuthEnabled || !url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'fixora-login-attempt' },
  });
}