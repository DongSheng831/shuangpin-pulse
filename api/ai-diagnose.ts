export const config = {
  runtime: 'edge'
};

export type EnvMap = Record<string, unknown>;

interface QuotaCheckResult {
  allowed: boolean;
  remaining: number;
}

const memoryQuotaMap = new Map<string, number>();

function okJson(payload: Record<string, unknown>): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    }
  });
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getTodayBeijingStr(): string {
  const nowUtcMs = Date.now() + 8 * 3600 * 1000;
  return new Date(nowUtcMs).toISOString().slice(0, 10);
}

function getEnv(name: string, env?: EnvMap): string {
  const fromArg = env?.[name];
  if (typeof fromArg === 'string' && fromArg.trim()) {
    return fromArg.trim();
  }
  const g = globalThis as unknown as {
    process?: { env?: Record<string, string | undefined> };
  };
  return (g.process?.env?.[name] || '').trim();
}

function normalizeSupabaseUrl(url: string): string {
  return url
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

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
          if (user?.id) return `user:${user.id}`;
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

      const rpcResp = await fetch(`${supabaseUrl}/rest/v1/rpc/consume_ai_quota`, {
        method: 'POST',
        headers: rpcHeaders,
        body: JSON.stringify({
          p_subject_key: subjectKey,
          p_date: today,
          p_limit: limit
        })
      });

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

function sanitizeDiagnosisJson(rawText: string) {
  const match = String(rawText || '').match(/\{[\s\S]*\}/);
  if (!match) return null;
  const parsed = JSON.parse(match[0]) as {
    rootCauseAnalysis?: string;
    fixTips?: string[];
    targetedDrillText?: string;
  };
  const cleanText = String(parsed.targetedDrillText || '')
    .replace(/[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim();
  const hanCount = (cleanText.match(/[\u4e00-\u9fa5]/g) || []).length;
  if (hanCount < 25) return null;

  return {
    rootCauseAnalysis: String(parsed.rootCauseAnalysis || '').trim(),
    fixTips: Array.isArray(parsed.fixTips)
      ? parsed.fixTips.map((t) => String(t).trim()).filter(Boolean).slice(0, 3)
      : [],
    targetedDrillText: cleanText
  };
}

/**
 * L2 Site-Owner Free AI Diagnose Proxy (/api/ai-diagnose).
 * Hard requirement: NEVER return 500/503 to avoid browser console errors.
 * Any unconfigured key, quota exhaustion, or upstream failure gracefully returns HTTP 200
 * with `{ available: false, fallbackReason }`.
 */
export async function handleAiDiagnoseRequest(
  req: Request,
  env?: EnvMap
): Promise<Response> {
  if (req.method !== 'POST') {
    return okJson({ available: false, fallbackReason: 'method_not_allowed' });
  }

  const aiApiKey = getEnv('AI_API_KEY', env);
  if (!aiApiKey) {
    return okJson({ available: false, fallbackReason: 'no_key' });
  }

  let body: { prompt?: string } = {};
  try {
    body = (await req.json()) as { prompt?: string };
  } catch {
    return okJson({ available: false, fallbackReason: 'invalid_request' });
  }

  const prompt = String(body.prompt || '').slice(0, 3600).trim();
  if (!prompt) {
    return okJson({ available: false, fallbackReason: 'missing_prompt' });
  }

  const dailyLimit = Math.max(1, Number(getEnv('AI_DAILY_LIMIT', env) || '3'));
  const today = getTodayBeijingStr();
  const subjectKey = await resolveSubjectKey(req, today, env);
  const quota = await consumeQuota(subjectKey, today, dailyLimit, env);

  if (!quota.allowed) {
    return okJson({
      available: false,
      fallbackReason: 'quota_exceeded',
      remainingQuota: 0,
      dailyLimit
    });
  }

  const baseUrl = (
    getEnv('AI_BASE_URL', env) ||
    getEnv('AI_API_BASE_URL', env) ||
    'https://api.deepseek.com/v1'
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
        temperature: 0.65,
        messages: [
          {
            role: 'system',
            content:
              '你是中文双拼私人教练，只输出合法 JSON，严禁在 targetedDrillText 中输出任何拼音或双拼编码。'
          },
          { role: 'user', content: prompt }
        ]
      })
    });

    if (!upstreamResp.ok) {
      return okJson({
        available: false,
        fallbackReason: 'upstream_unavailable',
        remainingQuota: quota.remaining,
        dailyLimit
      });
    }

    const data = (await upstreamResp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data?.choices?.[0]?.message?.content || '';
    const sanitized = sanitizeDiagnosisJson(raw);
    if (!sanitized || !sanitized.rootCauseAnalysis) {
      return okJson({
        available: false,
        fallbackReason: 'invalid_ai_payload',
        remainingQuota: quota.remaining,
        dailyLimit
      });
    }

    return okJson({
      available: true,
      ...sanitized,
      remainingQuota: quota.remaining,
      dailyLimit
    });
  } catch {
    return okJson({
      available: false,
      fallbackReason: 'upstream_unavailable',
      remainingQuota: quota.remaining,
      dailyLimit
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export default async function handler(req: Request): Promise<Response> {
  return handleAiDiagnoseRequest(req);
}
