import { getEnv, normalizeSupabaseUrl, type EnvMap } from './_rateLimit';

export const config = {
  runtime: 'edge'
};

const VALID_DB_SCHEMES = new Set([
  'ziranma',
  'xiaohe',
  'ms',
  'sougou',
  'abc'
]);

function jsonResp(
  status: number,
  payload: Record<string, unknown>,
  cacheControl: string
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': cacheControl
    }
  });
}

export async function handleWeeklyBoardRequest(
  req: Request,
  env?: EnvMap,
  fetchImpl: typeof fetch = fetch
): Promise<Response> {
  if (req.method !== 'GET') {
    return jsonResp(405, { ok: false, error: 'method_not_allowed' }, 'no-store');
  }

  let scheme = '';
  let week = '';
  try {
    const url = new URL(req.url);
    scheme = (url.searchParams.get('scheme') || '').trim();
    week = (url.searchParams.get('week') || '').trim();
  } catch {
    return jsonResp(400, { ok: false, error: 'invalid_url' }, 'no-store');
  }

  if (!VALID_DB_SCHEMES.has(scheme) || !/^\d{4}-W\d{2}$/.test(week)) {
    return jsonResp(400, { ok: false, error: 'invalid_params' }, 'no-store');
  }

  const supabaseUrl = normalizeSupabaseUrl(
    getEnv('SUPABASE_URL', env) || getEnv('VITE_SUPABASE_URL', env)
  );
  const supabaseAnonKey =
    getEnv('SUPABASE_ANON_KEY', env) || getEnv('VITE_SUPABASE_ANON_KEY', env);

  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResp(
      200,
      { ok: false, configured: false, entries: [] },
      'public, max-age=30'
    );
  }

  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), 5000)
    : null;

  try {
    const queryUrl =
      `${supabaseUrl}/rest/v1/v_weekly_steadiness_board` +
      `?select=rank_no,callsign,scheme,week_key,wpm,accuracy,submitted_at` +
      `&scheme=eq.${encodeURIComponent(scheme)}` +
      `&week_key=eq.${encodeURIComponent(week)}` +
      `&order=rank_no.asc` +
      `&limit=50`;

    const headers: Record<string, string> = {
      apikey: supabaseAnonKey
    };
    if (supabaseAnonKey.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${supabaseAnonKey}`;
    }

    const resp = await fetchImpl(queryUrl, {
      method: 'GET',
      signal: controller?.signal,
      headers
    });

    if (!resp.ok) {
      return jsonResp(
        502,
        { ok: false, configured: true, entries: [], error: 'upstream_error' },
        'no-store'
      );
    }

    const rows = (await resp.json()) as Array<Record<string, unknown>>;
    const entries = Array.isArray(rows)
      ? rows.map((row) => ({
          rank_no: Number(row.rank_no),
          callsign: String(row.callsign),
          scheme: String(row.scheme),
          week_key: String(row.week_key),
          wpm: Number(row.wpm),
          accuracy: Number(row.accuracy),
          submitted_at: String(row.submitted_at)
        }))
      : [];

    return jsonResp(
      200,
      { ok: true, configured: true, entries },
      'public, max-age=60, s-maxage=90, stale-while-revalidate=180'
    );
  } catch {
    return jsonResp(
      502,
      { ok: false, configured: true, entries: [], error: 'upstream_timeout' },
      'no-store'
    );
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
}

export default async function handler(req: Request): Promise<Response> {
  return handleWeeklyBoardRequest(req);
}
