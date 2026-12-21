import {
  checkSlidingWindowLimit,
  getEnv,
  getTodayBeijingStr,
  normalizeSupabaseUrl,
  sha256Hex,
  type EnvMap
} from './_rateLimit';

export const config = {
  runtime: 'edge'
};

export type { EnvMap };

interface QuotaCheckResult {
  allowed: boolean;
  remaining: number;
}

const memoryQuotaMap = new Map<string, number>();

async function resolveSubjectKey(
  req: Request,
  today: string,
  env?: EnvMap
): Promise<string> {
  const authHeader = req.headers.get('authorization') || '';
  const supabaseUrl = normalizeSupabaseUrl(
    getEnv('SUPABASE_URL', env) || getEnv('VITE_SUPABASE_URL', env)
  );
  const supabaseAnonKey =
    getEnv('SUPABASE_ANON_KEY', env) || getEnv('VITE_SUPABASE_ANON_KEY', env);

  if (authHeader.startsWith('Bearer ') && supabaseUrl && supabaseAnonKey) {
    const token = authHeader.slice(7).trim();
    if (token) {
      try {
        const userResp = await fetch(`${supabaseUrl}/auth/v1/user`, {
          headers: {
            Authorization: `Bearer ${token}`,
            apikey: supabaseAnonKey
          }
        });
        if (userResp.ok) {
          const user = (await userResp.json()) as { id?: string };
          if (user?.id) {
            return `user:${user.id}`;
          }
        }
      } catch {
        // Fallback to IP subject
      }
    }
  }

  const forwarded = req.headers.get('x-forwarded-for') || '';
  const clientIp =
    forwarded.split(',')[0]?.trim() ||
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-real-ip') ||
    'unknown';
  const salt = getEnv('QUOTA_HASH_SALT', env) || 'shuangpin-pulse';
  const ipHash = await sha256Hex(`${clientIp}::${today}::${salt}`);
  return `ip:${ipHash.slice(0, 24)}`;
}

async function consumeQuota(
  subjectKey: string,
  today: string,
  limit: number,
  env?: EnvMap
): Promise<QuotaCheckResult> {
  const supabaseUrl = normalizeSupabaseUrl(
    getEnv('SUPABASE_URL', env) || getEnv('VITE_SUPABASE_URL', env)
  );
  const serviceRoleKey = getEnv('SUPABASE_SERVICE_ROLE_KEY', env);

  if (supabaseUrl && serviceRoleKey) {
    try {
      const rpcHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        apikey: serviceRoleKey
      };
      if (serviceRoleKey.startsWith('eyJ')) {
        rpcHeaders.Authorization = `Bearer ${serviceRoleKey}`;
      }

      const rpcResp = await fetch(
        `${supabaseUrl}/rest/v1/rpc/consume_ai_quota`,
        {
          method: 'POST',
          headers: rpcHeaders,
          body: JSON.stringify({
            p_subject_key: subjectKey,
            p_date: today,
            p_limit: limit
          })
        }
      );

      if (rpcResp.ok) {
        const rows = (await rpcResp.json()) as Array<{
          allowed: boolean;
          remaining: number;
        }>;
        if (Array.isArray(rows) && rows.length > 0) {
          return {
            allowed: Boolean(rows[0].allowed),
            remaining: Number(rows[0].remaining || 0)
          };
        }
      }
    } catch {
      // Fallback to in-memory quota
    }
  }

  const key = `${today}::${subjectKey}`;
  const used = memoryQuotaMap.get(key) || 0;
  if (used >= limit) {
    return { allowed: false, remaining: 0 };
  }
  const nextUsed = used + 1;
  memoryQuotaMap.set(key, nextUsed);
  return { allowed: true, remaining: Math.max(limit - nextUsed, 0) };
}

function sanitizeJsonResponse(rawText: string) {
  const match = rawText.match(/\{[\s\S]*\}/);
  if (!match) return null;
  const parsed = JSON.parse(match[0]) as {
    title?: string;
    focus?: string;
    comment?: string;
    tips?: string[];
    text?: string;
  };
  const cleanText = String(parsed.text || '').trim();
  const hanCount = (cleanText.match(/[\u4e00-\u9fa5]/g) || []).length;
  if (hanCount < 15) return null;

  return {
    title: String(parsed.title || '专属靶向短文').trim(),
    focus: String(parsed.focus || 'AI 靶向定制').trim(),
    comment: String(parsed.comment || '').trim(),
    tips: Array.isArray(parsed.tips)
      ? parsed.tips.map((t) => String(t).trim()).filter(Boolean).slice(0, 3)
      : [],
    text: cleanText
  };
}

export async function handleGenerateRequest(
  req: Request,
  env?: EnvMap
): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const aiApiKey = getEnv('AI_API_KEY', env);
  if (!aiApiKey) {
    return new Response(
      JSON.stringify({ error: 'Edge AI proxy not configured' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  let body: { prompt?: string } = {};
  try {
    body = (await req.json()) as { prompt?: string };
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const prompt = String(body.prompt || '').slice(0, 2400).trim();
  if (!prompt) {
    return new Response(JSON.stringify({ error: 'Missing prompt' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const dailyLimit = Math.max(1, Number(getEnv('AI_DAILY_LIMIT', env) || '3'));
  const today = getTodayBeijingStr();
  const subjectKey = await resolveSubjectKey(req, today, env);

  const burstLimit = Math.max(1, Number(getEnv('AI_BURST_LIMIT', env) || '2'));
  const burstWindowMs =
    Math.max(5, Number(getEnv('AI_BURST_WINDOW_SEC', env) || '60')) * 1000;
  const burst = checkSlidingWindowLimit(
    `ai_generate:${subjectKey}`,
    burstWindowMs,
    burstLimit
  );
  if (!burst.allowed) {
    return new Response(
      JSON.stringify({
        error: 'Too many requests',
        retryAfterSec: burst.retryAfterSec
      }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': String(burst.retryAfterSec),
          'Cache-Control': 'no-store'
        }
      }
    );
  }

  const quota = await consumeQuota(subjectKey, today, dailyLimit, env);

  if (!quota.allowed) {
    return new Response(
      JSON.stringify({ error: 'Daily free quota exceeded', remainingQuota: 0 }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const baseUrl = (
    getEnv('AI_API_BASE_URL', env) || 'https://api.deepseek.com/v1'
  ).replace(/\/+$/, '');
  const model = getEnv('AI_MODEL', env) || 'deepseek-chat';

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const upstreamResp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aiApiKey}`
      },
      body: JSON.stringify({
        model,
        temperature: 0.7,
        messages: [
          {
            role: 'system',
            content:
              '你是中文双拼私人教练，只输出纯 JSON，严禁输出任何拼音或双拼编码。'
          },
          { role: 'user', content: prompt }
        ]
      })
    });

    if (!upstreamResp.ok) {
      return new Response(
        JSON.stringify({ error: `Upstream HTTP ${upstreamResp.status}` }),
        { status: 502, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const data = (await upstreamResp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data?.choices?.[0]?.message?.content || '';
    const sanitized = sanitizeJsonResponse(raw);
    if (!sanitized) {
      return new Response(
        JSON.stringify({ error: 'Invalid AI JSON payload' }),
        { status: 502, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        ...sanitized,
        remainingQuota: quota.remaining,
        dailyLimit
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch {
    return new Response(JSON.stringify({ error: 'Upstream request failed' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' }
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export default async function handler(req: Request): Promise<Response> {
  return handleGenerateRequest(req);
}
