export function normalizeSupabaseUrl(raw: unknown): string {
  return String(raw || '')
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

export function isSupabaseConfigured(): boolean {
  const url = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL);
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  return Boolean(url && anonKey && String(anonKey).trim());
}

export function hasStoredSupabaseSession(): boolean {
  try {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash || '';
      const search = window.location.search || '';
      if (
        /(?:access_token|refresh_token|code|type=email)=?/i.test(hash) ||
        /(?:code|token_hash|type=email)=?/i.test(search)
      ) {
        return true;
      }
    }
    if (typeof localStorage !== 'undefined') {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && /^sb-.*-auth-token$/.test(key) && localStorage.getItem(key)) {
          return true;
        }
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return false;
}
