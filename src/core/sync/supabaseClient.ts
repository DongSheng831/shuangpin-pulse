import type { SupabaseClient } from '@supabase/supabase-js';
import { isSupabaseConfigured, normalizeSupabaseUrl } from './supabaseConfig';

export { isSupabaseConfigured };

let cachedClient: SupabaseClient | null = null;
let clientPromise: Promise<SupabaseClient | null> | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  return cachedClient;
}

export async function getSupabaseClientAsync(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured()) return null;
  if (cachedClient) return cachedClient;
  if (!clientPromise) {
    clientPromise = import('@supabase/supabase-js')
      .then(({ createClient }) => {
        if (!cachedClient) {
          cachedClient = createClient(
            normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL),
            String(import.meta.env.VITE_SUPABASE_ANON_KEY).trim(),
            {
              auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: true
              }
            }
          );
        }
        return cachedClient;
      })
      .catch(() => {
        clientPromise = null;
        return null;
      });
  }
  return clientPromise;
}
