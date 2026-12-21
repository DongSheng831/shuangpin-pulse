export type EnvMap = Record<string, unknown>;

export interface SlidingWindowResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export interface DailyLimitResult {
  allowed: boolean;
  remaining: number;
}

const slidingWindowMap = new Map<string, number[]>();
const memoryDailyMap = new Map<string, number>();

export function getEnv(name: string, env?: EnvMap): string {
  const fromArg = env?.[name];
  if (typeof fromArg === 'string' && fromArg.trim()) {
    return fromArg.trim();
  }
  const g = globalThis as unknown as {
    process?: { env?: Record<string, string | undefined> };
  };
  return (g.process?.env?.[name] || '').trim();
}

export function normalizeSupabaseUrl(url: string): string {
  return url
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

export function getTodayBeijingStr(nowMs: number = Date.now()): string {
  const nowUtcMs = nowMs + 8 * 3600 * 1000;
  return new Date(nowUtcMs).toISOString().slice(0, 10);
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function resolveClientIpHash(
  req: Request,
  today: string,
  env?: EnvMap
): Promise<string> {
  const forwarded = req.headers.get('x-forwarded-for') || '';
  const clientIp =
    req.headers.get('cf-connecting-ip')?.trim() ||
    forwarded.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    'unknown';
  const salt = getEnv('QUOTA_HASH_SALT', env) || 'shuangpin-pulse';
  const ipHash = await sha256Hex(`${clientIp}::${today}::${salt}`);
  return `ip:${ipHash.slice(0, 24)}`;
}

export function checkSlidingWindowLimit(
  bucketKey: string,
  windowMs: number,
  maxRequests: number,
  nowMs: number = Date.now()
): SlidingWindowResult {
  const safeWindow = Math.max(1000, windowMs);
  const safeMax = Math.max(1, maxRequests);
  const cutoff = nowMs - safeWindow;

  if (slidingWindowMap.size > 2000) {
    for (const [k, stamps] of slidingWindowMap.entries()) {
      const active = stamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        slidingWindowMap.delete(k);
      } else {
        slidingWindowMap.set(k, active);
      }
    }
  }

  const existing = slidingWindowMap.get(bucketKey) || [];
  const active = existing.filter((ts) => ts > cutoff);

  if (active.length >= safeMax) {
    slidingWindowMap.set(bucketKey, active);
    const oldest = active[0] ?? nowMs;
    const retryAfterMs = Math.max(1000, oldest + safeWindow - nowMs);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.ceil(retryAfterMs / 1000)
    };
  }

  active.push(nowMs);
  slidingWindowMap.set(bucketKey, active);
  return {
    allowed: true,
    remaining: Math.max(safeMax - active.length, 0),
    retryAfterSec: 0
  };
}

export function checkMemoryDailyLimit(
  bucketKey: string,
  limit: number
): DailyLimitResult {
  const safeLimit = Math.max(1, limit);
  if (memoryDailyMap.size > 4000) {
    const todayPrefix = getTodayBeijingStr();
    for (const k of memoryDailyMap.keys()) {
      if (!k.includes(todayPrefix)) {
        memoryDailyMap.delete(k);
      }
    }
  }

  const used = memoryDailyMap.get(bucketKey) || 0;
  if (used >= safeLimit) {
    return { allowed: false, remaining: 0 };
  }
  const nextUsed = used + 1;
  memoryDailyMap.set(bucketKey, nextUsed);
  return {
    allowed: true,
    remaining: Math.max(safeLimit - nextUsed, 0)
  };
}

export function resetRateLimitStores(): void {
  slidingWindowMap.clear();
  memoryDailyMap.clear();
}
