import { getEnv, normalizeSupabaseUrl, type EnvMap } from './_rateLimit';

export const config = {
  runtime: 'edge'
};

const VALID_DB_SCHEMES = new Set([
  'all',
  'ziranma',
  'xiaohe',
  'ms',
  'sougou',
  'abc',
  'custom'
]);

function sanitizeBoardSchemeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/<[^>]*>/g, '')
    .replace(/[<>"'`&\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;
  return Array.from(cleaned).slice(0, 10).join('');
}

interface NormalizedBoardRow {
  rank_no: number;
  callsign: string;
  scheme: string;
  scheme_name: string | null;
  schemeName: string | null;
  week_key: string;
  wpm: number;
  accuracy: number;
  submitted_at: string;
}

function normalizeAndRankRows(
  rows: Array<Record<string, unknown>>,
  isAllBoard: boolean
): NormalizedBoardRow[] {
  const mapped: NormalizedBoardRow[] = rows.map((row) => {
    const cleanName = sanitizeBoardSchemeName(
      row.custom_scheme_name ?? row.schemeName ?? row.scheme_name
    );
    return {
      rank_no: Number(row.rank_no),
      callsign: String(row.callsign),
      scheme: String(row.scheme),
      scheme_name: cleanName,
      schemeName: cleanName,
      week_key: String(row.week_key),
      wpm: Number(row.wpm),
      accuracy: Number(row.accuracy),
      submitted_at: String(row.submitted_at)
    };
  });

  if (!isAllBoard) {
    return mapped.slice(0, 50);
  }

  // Overall board ('all'): deduplicate by callsign keeping each player's best score
  const sorted = [...mapped].sort((a, b) => {
    if (b.wpm !== a.wpm) return b.wpm - a.wpm;
    if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
    return a.submitted_at.localeCompare(b.submitted_at);
  });

  const bestByUser = new Map<string, NormalizedBoardRow>();
  for (const row of sorted) {
    if (!bestByUser.has(row.callsign)) {
      bestByUser.set(row.callsign, row);
    }
  }

  return Array.from(bestByUser.values())
    .slice(0, 50)
    .map((row, idx) => ({
      ...row,
      rank_no: idx + 1
    }));
}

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
    const isAllBoard = scheme === 'all';
    const buildQueryUrl = (includeCustomName: boolean) => {
      const selectCols = includeCustomName
        ? 'rank_no,callsign,scheme,custom_scheme_name,week_key,wpm,accuracy,submitted_at'
        : 'rank_no,callsign,scheme,week_key,wpm,accuracy,submitted_at';
      if (isAllBoard) {
        return (
          `${supabaseUrl}/rest/v1/v_weekly_steadiness_board` +
          `?select=${selectCols}` +
          `&week_key=eq.${encodeURIComponent(week)}` +
          `&order=wpm.desc,accuracy.desc,submitted_at.asc` +
          `&limit=150`
        );
      }
      return (
        `${supabaseUrl}/rest/v1/v_weekly_steadiness_board` +
        `?select=${selectCols}` +
        `&scheme=eq.${encodeURIComponent(scheme)}` +
        `&week_key=eq.${encodeURIComponent(week)}` +
        `&order=rank_no.asc` +
        `&limit=50`
      );
    };

    const headers: Record<string, string> = {
      apikey: supabaseAnonKey
    };
    if (supabaseAnonKey.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${supabaseAnonKey}`;
    }

    let resp = await fetchImpl(buildQueryUrl(true), {
      method: 'GET',
      signal: controller?.signal,
      headers
    });

    if (resp.status === 400) {
      resp = await fetchImpl(buildQueryUrl(false), {
        method: 'GET',
        signal: controller?.signal,
        headers
      });
    }

    if (!resp.ok) {
      return jsonResp(
        502,
        { ok: false, configured: true, entries: [], error: 'upstream_error' },
        'no-store'
      );
    }

    const rows = (await resp.json()) as Array<Record<string, unknown>>;
    const entries = Array.isArray(rows)
      ? normalizeAndRankRows(rows, isAllBoard)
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
