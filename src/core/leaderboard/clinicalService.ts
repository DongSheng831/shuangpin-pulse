import { buildClinicalPassage } from '../corpus/clinicalPassage';
import { sanitizeBoardSchemeName } from '../schemes/customSchemes';
import { isCustomSchemeId } from '../schemes/meta';
import type { BuiltInSchemeId, SchemeId } from '../schemes/types';
import { getSupabaseClientAsync, isSupabaseConfigured } from '../sync/supabaseClient';
import {
  BOARD_MIN_ACCURACY,
  LEGACY_PENDING_CLINICAL_STORAGE_KEY,
  PENDING_CALLSIGN_STORAGE_KEY,
  PENDING_GUEST_CLAIM_STORAGE_KEY
} from './constants';

export type DbSchemeId = 'ziranma' | 'xiaohe' | 'ms' | 'sougou' | 'abc' | 'custom';
export type WeeklyBoardTabId = 'all' | BuiltInSchemeId;

export { BOARD_MIN_ACCURACY };

export interface ClinicalTelemetry {
  mean_iki: number;
  std_iki: number;
  min_iki: number;
  sample_count: number;
  blur_count: number;
}

export interface LeaderboardProfile {
  user_id: string;
  callsign: string;
  preferred_scheme: DbSchemeId;
  show_on_board: boolean;
  updated_at: string;
}

export interface WeeklyBoardEntry {
  rank_no: number;
  callsign: string;
  scheme: DbSchemeId;
  scheme_name?: string | null;
  schemeName?: string | null;
  week_key: string;
  wpm: number;
  accuracy: number;
  submitted_at: string;
}

export interface ClinicalSubmitResult {
  ok: boolean;
  status?: string;
  eligible?: boolean;
  error?: string;
}

export interface ClinicalRunSummary {
  schemeId: SchemeId;
  weekKey: string;
  wpm: number;
  accuracy: number;
  charCount: number;
  correctCount: number;
  wrongCount: number;
  wrongChars: string[];
  telemetry: ClinicalTelemetry;
  finishedAt: number;
}

export interface PendingGuestClaim {
  claimToken: string;
  schemeId: SchemeId;
  weekKey: string;
  wpm: number;
  accuracy: number;
  charCount: number;
  claimExpiresAt: string;
}

export interface GuestVerifyState {
  status: 'idle' | 'verifying' | 'verified' | 'unverified';
  claim?: PendingGuestClaim;
  reason?: string;
}

export interface GuestStartResult {
  ok: boolean;
  sessionId?: string;
  claimToken?: string;
  weekKey?: string;
  error?: string;
}

export interface GuestFinishResult {
  ok: boolean;
  eligible?: boolean;
  isVerified?: boolean;
  claimExpiresAt?: string;
  reason?: string;
  error?: string;
}

export interface GuestClaimResult {
  ok: boolean;
  claimed: boolean;
  eligible?: boolean;
  sessionId?: string;
  schemeId?: SchemeId;
  weekKey?: string;
  wpm?: number;
  accuracy?: number;
  reason?: string;
  error?: string;
}

const SCHEME_TO_DB: Record<BuiltInSchemeId, DbSchemeId> = {
  zrm: 'ziranma',
  xiaohe: 'xiaohe',
  ms: 'ms',
  sogou: 'sougou',
  abc: 'abc'
};

const DB_TO_SCHEME: Record<DbSchemeId, BuiltInSchemeId> = {
  ziranma: 'zrm',
  xiaohe: 'xiaohe',
  ms: 'ms',
  sougou: 'sogou',
  abc: 'abc',
  custom: 'zrm'
};

const SCHEME_HEADER_NAME: Record<BuiltInSchemeId, string> = {
  zrm: 'ZIRANMA',
  xiaohe: 'XIAOHE',
  ms: 'MS',
  sogou: 'SOGOU',
  abc: 'ABC'
};

const DB_SCHEME_DISPLAY_LABEL: Record<DbSchemeId, string> = {
  ziranma: '自然码',
  xiaohe: '小鹤双拼',
  ms: '微软双拼',
  sougou: '搜狗双拼',
  abc: '智能ABC',
  custom: '自定义方案'
};

export function toDbScheme(schemeId: SchemeId | 'custom'): DbSchemeId {
  if (schemeId === 'custom' || isCustomSchemeId(schemeId)) {
    return 'custom';
  }
  return SCHEME_TO_DB[schemeId] || 'ziranma';
}

export function fromDbScheme(dbScheme: DbSchemeId): SchemeId {
  return DB_TO_SCHEME[dbScheme] || 'zrm';
}

export function formatSchemeHeaderName(
  schemeId: SchemeId | WeeklyBoardTabId
): string {
  if (schemeId === 'all') return 'ALL';
  if (isCustomSchemeId(schemeId)) return 'CUSTOM';
  return SCHEME_HEADER_NAME[schemeId] || 'ZIRANMA';
}

export function getBoardSchemeBadgeLabel(
  dbScheme: DbSchemeId,
  schemeName?: string | null
): string {
  if (dbScheme === 'custom') {
    return sanitizeBoardSchemeName(schemeName) || '自定义方案';
  }
  return sanitizeBoardSchemeName(schemeName) || DB_SCHEME_DISPLAY_LABEL[dbScheme] || '自然码';
}

/**
 * Computes ISO week key in Asia/Shanghai (UTC+8) matching Postgres:
 * `to_char(now() at time zone 'Asia/Shanghai', 'IYYY-"W"IW')`.
 */
export function getCurrentShanghaiWeekKey(now: Date = new Date()): string {
  const shanghaiMs = now.getTime() + 8 * 3600 * 1000;
  const d = new Date(shanghaiMs);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const isoYear = target.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const weekNo = Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${isoYear}-W${String(weekNo).padStart(2, '0')}`;
}

export function formatIssueLabel(
  weekKey: string,
  schemeId: SchemeId | WeeklyBoardTabId
): string {
  return `ISSUE ${weekKey.replace('-', '·')} / ${formatSchemeHeaderName(schemeId)}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeIkiTelemetry(
  intervalsMs: number[],
  blurCount: number
): ClinicalTelemetry {
  const cleanBlur = Math.max(0, Math.floor(blurCount));
  if (intervalsMs.length === 0) {
    return {
      mean_iki: 0,
      std_iki: 0,
      min_iki: 0,
      sample_count: 0,
      blur_count: cleanBlur
    };
  }

  let sum = 0;
  let min = Infinity;
  for (const val of intervalsMs) {
    sum += val;
    if (val < min) min = val;
  }
  const mean = sum / intervalsMs.length;

  let sqDiffSum = 0;
  for (const val of intervalsMs) {
    const diff = val - mean;
    sqDiffSum += diff * diff;
  }
  const std = Math.sqrt(sqDiffSum / intervalsMs.length);

  return {
    mean_iki: round2(mean),
    std_iki: round2(std),
    min_iki: round2(min),
    sample_count: intervalsMs.length,
    blur_count: cleanBlur
  };
}

export function validateCallsign(raw: string): {
  ok: boolean;
  value: string;
  error?: string;
} {
  const trimmed = raw.trim();
  const len = Array.from(trimmed).length;
  if (len < 2 || len > 16) {
    return {
      ok: false,
      value: trimmed,
      error: '代号长度需为 2–16 个字符'
    };
  }
  return { ok: true, value: trimmed };
}

export { buildClinicalPassage };

export async function startClinicalSession(
  schemeId: SchemeId,
  schemeName?: string
): Promise<{ ok: boolean; sessionId?: string; error?: string }> {
  const client = await getSupabaseClientAsync();
  if (!client || !isSupabaseConfigured()) {
    return { ok: false, error: '当前站点未配置云同步服务' };
  }
  try {
    const dbScheme = toDbScheme(schemeId);
    const cleanName = sanitizeBoardSchemeName(schemeName);
    const rpcArgs: Record<string, unknown> = { p_scheme: dbScheme };
    if (cleanName) {
      rpcArgs.p_scheme_name = cleanName;
    }
    const { data, error } = await client.rpc('start_clinical_session', rpcArgs);
    if (error || typeof data !== 'string') {
      return { ok: false, error: error?.message || '无法启动云端压测会话' };
    }
    return { ok: true, sessionId: data };
  } catch {
    return { ok: false, error: '启动云端压测失败，请检查网络连接' };
  }
}

export async function submitClinicalSession(args: {
  sessionId: string;
  wpm: number;
  accuracy: number;
  charCount: number;
  telemetry: ClinicalTelemetry;
}): Promise<ClinicalSubmitResult> {
  const client = await getSupabaseClientAsync();
  if (!client || !isSupabaseConfigured()) {
    return { ok: false, error: '当前站点未配置云同步服务' };
  }
  try {
    const { data, error } = await client.rpc('submit_clinical_session', {
      p_session_id: args.sessionId,
      p_wpm: args.wpm,
      p_accuracy: args.accuracy,
      p_char_count: args.charCount,
      p_telemetry: args.telemetry
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    invalidateWeeklyBoardCache();
    const payload = (data || {}) as { status?: string; eligible?: boolean };
    return {
      ok: true,
      status: payload.status || 'recorded',
      eligible: Boolean(payload.eligible)
    };
  } catch {
    return { ok: false, error: '提交成绩失败，本地成绩已保留' };
  }
}

export async function fetchLeaderboardProfile(
  userId: string
): Promise<{ ok: boolean; profile: LeaderboardProfile | null; error?: string }> {
  const client = await getSupabaseClientAsync();
  if (!client || !isSupabaseConfigured()) {
    return { ok: false, profile: null, error: '当前站点未配置云同步服务' };
  }
  try {
    const { data, error } = await client
      .from('leaderboard_profiles')
      .select('user_id, callsign, preferred_scheme, show_on_board, updated_at')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) {
      return { ok: false, profile: null, error: error.message };
    }
    return { ok: true, profile: (data as LeaderboardProfile | null) ?? null };
  } catch {
    return { ok: false, profile: null, error: '读取榜单档案失败' };
  }
}

export async function upsertLeaderboardCallsign(args: {
  userId: string;
  callsign: string;
  schemeId: SchemeId;
  showOnBoard?: boolean;
}): Promise<{ ok: boolean; profile?: LeaderboardProfile; error?: string }> {
  const validated = validateCallsign(args.callsign);
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }
  const client = await getSupabaseClientAsync();
  if (!client || !isSupabaseConfigured()) {
    return { ok: false, error: '当前站点未配置云同步服务' };
  }
  try {
    const { data, error } = await client
      .from('leaderboard_profiles')
      .upsert(
        {
          user_id: args.userId,
          callsign: validated.value,
          preferred_scheme: toDbScheme(args.schemeId),
          show_on_board: args.showOnBoard ?? true,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'user_id' }
      )
      .select('user_id, callsign, preferred_scheme, show_on_board, updated_at')
      .single();
    if (error) {
      return { ok: false, error: error.message };
    }
    invalidateWeeklyBoardCache();
    return { ok: true, profile: data as LeaderboardProfile };
  } catch {
    return { ok: false, error: '保存榜单代号失败，请检查网络连接' };
  }
}

export async function updateShowOnBoard(
  userId: string,
  showOnBoard: boolean
): Promise<{ ok: boolean; error?: string }> {
  const client = await getSupabaseClientAsync();
  if (!client || !isSupabaseConfigured()) {
    return { ok: false, error: '当前站点未配置云同步服务' };
  }
  try {
    const { error } = await client
      .from('leaderboard_profiles')
      .update({
        show_on_board: showOnBoard,
        updated_at: new Date().toISOString()
      })
      .eq('user_id', userId);
    if (error) {
      return { ok: false, error: error.message };
    }
    invalidateWeeklyBoardCache();
    return { ok: true };
  } catch {
    return { ok: false, error: '更新上榜可见性失败' };
  }
}

export const WEEKLY_BOARD_CACHE_TTL_MS = 90_000;
const WEEKLY_BOARD_CACHE_PREFIX = 'shuangpin_weekly_board_cache_v1::';

interface CachedWeeklyBoard {
  entries: WeeklyBoardEntry[];
  cachedAt: number;
}

const memoryBoardCache = new Map<string, CachedWeeklyBoard>();
const inflightBoardRequests = new Map<
  string,
  Promise<{
    ok: boolean;
    entries: WeeklyBoardEntry[];
    configured: boolean;
    error?: string;
  }>
>();

function toBoardQueryScheme(tabOrSchemeId: WeeklyBoardTabId | SchemeId): DbSchemeId | 'all' {
  if (tabOrSchemeId === 'all') return 'all';
  return toDbScheme(tabOrSchemeId);
}

function getBoardCacheKey(
  tabOrSchemeId: WeeklyBoardTabId | SchemeId,
  weekKey: string
): string {
  return `${toBoardQueryScheme(tabOrSchemeId)}::${weekKey}`;
}

function readCachedBoard(
  cacheKey: string,
  nowMs: number = Date.now()
): WeeklyBoardEntry[] | null {
  const mem = memoryBoardCache.get(cacheKey);
  if (mem && nowMs - mem.cachedAt < WEEKLY_BOARD_CACHE_TTL_MS) {
    return mem.entries;
  }
  if (mem) {
    memoryBoardCache.delete(cacheKey);
  }

  if (typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(`${WEEKLY_BOARD_CACHE_PREFIX}${cacheKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedWeeklyBoard>;
    if (
      !parsed ||
      typeof parsed.cachedAt !== 'number' ||
      !Array.isArray(parsed.entries) ||
      nowMs - parsed.cachedAt >= WEEKLY_BOARD_CACHE_TTL_MS
    ) {
      sessionStorage.removeItem(`${WEEKLY_BOARD_CACHE_PREFIX}${cacheKey}`);
      return null;
    }
    memoryBoardCache.set(cacheKey, {
      entries: parsed.entries,
      cachedAt: parsed.cachedAt
    });
    return parsed.entries;
  } catch {
    return null;
  }
}

function writeCachedBoard(
  cacheKey: string,
  entries: WeeklyBoardEntry[],
  nowMs: number = Date.now()
): void {
  const record: CachedWeeklyBoard = { entries, cachedAt: nowMs };
  memoryBoardCache.set(cacheKey, record);
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(
      `${WEEKLY_BOARD_CACHE_PREFIX}${cacheKey}`,
      JSON.stringify(record)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function invalidateWeeklyBoardCache(
  schemeId?: WeeklyBoardTabId | SchemeId,
  weekKey?: string
): void {
  if (schemeId && weekKey) {
    const key = getBoardCacheKey(schemeId, weekKey);
    memoryBoardCache.delete(key);
    if (typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.removeItem(`${WEEKLY_BOARD_CACHE_PREFIX}${key}`);
      } catch {
        // Ignore
      }
    }
    return;
  }

  memoryBoardCache.clear();
  if (typeof sessionStorage !== 'undefined') {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(WEEKLY_BOARD_CACHE_PREFIX)) {
          keysToRemove.push(k);
        }
      }
      for (const k of keysToRemove) {
        sessionStorage.removeItem(k);
      }
    } catch {
      // Ignore
    }
  }
}

export async function fetchWeeklySteadinessBoard(
  schemeId: WeeklyBoardTabId | SchemeId,
  weekKey: string,
  options: {
    forceRefresh?: boolean;
    fetchImpl?: typeof fetch;
    nowMs?: number;
  } = {}
): Promise<{
  ok: boolean;
  entries: WeeklyBoardEntry[];
  configured: boolean;
  error?: string;
}> {
  if (!isSupabaseConfigured()) {
    return { ok: false, entries: [], configured: false };
  }

  const cacheKey = getBoardCacheKey(schemeId, weekKey);
  const nowMs = options.nowMs ?? Date.now();
  if (!options.forceRefresh) {
    const cached = readCachedBoard(cacheKey, nowMs);
    if (cached) {
      return { ok: true, entries: cached, configured: true };
    }
    const inflight = inflightBoardRequests.get(cacheKey);
    if (inflight) return inflight;
  }

  const task = (async () => {
    const queryScheme = toBoardQueryScheme(schemeId);

    if (!options.forceRefresh) {
      const fetchImpl =
        options.fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
      if (fetchImpl) {
        try {
          const edgeResp = await fetchImpl(
            `/api/weekly-board?scheme=${encodeURIComponent(queryScheme)}&week=${encodeURIComponent(weekKey)}`,
            { method: 'GET' }
          );
          const ct = (edgeResp.headers.get('content-type') || '').toLowerCase();
          if (edgeResp.ok && ct.includes('application/json')) {
            const payload = (await edgeResp.json()) as {
              ok?: boolean;
              configured?: boolean;
              entries?: WeeklyBoardEntry[];
            };
            if (payload.ok && Array.isArray(payload.entries)) {
              writeCachedBoard(cacheKey, payload.entries, Date.now());
              return { ok: true, entries: payload.entries, configured: true };
            }
          }
        } catch {
          // Fallback to direct Supabase query
        }
      }
    }

    const client = await getSupabaseClientAsync();
    if (!client) {
      return { ok: false, entries: [], configured: false };
    }

    try {
      const isAllBoard = queryScheme === 'all';
      let query = client
        .from('v_weekly_steadiness_board')
        .select('rank_no, callsign, scheme, custom_scheme_name, week_key, wpm, accuracy, submitted_at')
        .eq('week_key', weekKey);

      if (isAllBoard) {
        query = query
          .order('wpm', { ascending: false })
          .order('accuracy', { ascending: false })
          .order('submitted_at', { ascending: true })
          .limit(150);
      } else {
        query = query
          .eq('scheme', queryScheme)
          .order('rank_no', { ascending: true })
          .limit(50);
      }

      let { data, error } = await query;

      if (error) {
        let fallbackQuery = client
          .from('v_weekly_steadiness_board')
          .select('rank_no, callsign, scheme, week_key, wpm, accuracy, submitted_at')
          .eq('week_key', weekKey);

        if (isAllBoard) {
          fallbackQuery = fallbackQuery
            .order('wpm', { ascending: false })
            .order('accuracy', { ascending: false })
            .order('submitted_at', { ascending: true })
            .limit(150);
        } else {
          fallbackQuery = fallbackQuery
            .eq('scheme', queryScheme)
            .order('rank_no', { ascending: true })
            .limit(50);
        }

        const fallbackRes = await fallbackQuery;
        data = fallbackRes.data as typeof data;
        error = fallbackRes.error;
      }

      if (error) {
        return { ok: false, entries: [], configured: true, error: error.message };
      }

      const rawEntries: WeeklyBoardEntry[] = (data || []).map((row) => {
        const rec = row as Record<string, unknown>;
        const cleanSchemeName = sanitizeBoardSchemeName(
          (rec.custom_scheme_name as string | null | undefined) ??
            (rec.schemeName as string | null | undefined) ??
            (rec.scheme_name as string | null | undefined)
        );
        return {
          rank_no: Number(rec.rank_no),
          callsign: String(rec.callsign),
          scheme: rec.scheme as DbSchemeId,
          scheme_name: cleanSchemeName,
          schemeName: cleanSchemeName,
          week_key: String(rec.week_key),
          wpm: Number(rec.wpm),
          accuracy: Number(rec.accuracy),
          submitted_at: String(rec.submitted_at)
        };
      });

      let entries = rawEntries;
      if (isAllBoard) {
        const bestByCallsign = new Map<string, WeeklyBoardEntry>();
        for (const item of rawEntries) {
          if (!bestByCallsign.has(item.callsign)) {
            bestByCallsign.set(item.callsign, item);
          }
        }
        entries = Array.from(bestByCallsign.values())
          .slice(0, 50)
          .map((item, idx) => ({ ...item, rank_no: idx + 1 }));
      }

      writeCachedBoard(cacheKey, entries, Date.now());
      return { ok: true, entries, configured: true };
    } catch {
      return {
        ok: false,
        entries: [],
        configured: true,
        error: '读取周度稳健榜失败，请稍后重试'
      };
    }
  })().finally(() => {
    inflightBoardRequests.delete(cacheKey);
  });

  if (!options.forceRefresh) {
    inflightBoardRequests.set(cacheKey, task);
  }
  return task;
}

/**
 * Predicts 1-based rank on the weekly steadiness board using the exact
 * SQL ordering (`wpm desc, accuracy desc`). Returns null when the board is empty
 * or rank exceeds top 50.
 */
export function predictWeeklyRank(
  entries: Pick<WeeklyBoardEntry, 'wpm' | 'accuracy'>[],
  wpm: number,
  accuracy: number
): number | null {
  if (!entries || entries.length === 0) return null;
  let higherCount = 0;
  for (const row of entries) {
    if (row.wpm > wpm || (row.wpm === wpm && row.accuracy > accuracy)) {
      higherCount += 1;
    }
  }
  const rank = higherCount + 1;
  return rank <= 50 ? rank : null;
}

export function savePendingGuestClaim(claim: PendingGuestClaim): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(PENDING_GUEST_CLAIM_STORAGE_KEY, JSON.stringify(claim));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPendingGuestClaim(): PendingGuestClaim | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PENDING_GUEST_CLAIM_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingGuestClaim>;
    if (
      !parsed ||
      typeof parsed.claimToken !== 'string' ||
      parsed.claimToken.trim().length === 0 ||
      !parsed.schemeId ||
      typeof parsed.weekKey !== 'string' ||
      typeof parsed.wpm !== 'number' ||
      typeof parsed.accuracy !== 'number' ||
      typeof parsed.charCount !== 'number' ||
      typeof parsed.claimExpiresAt !== 'string'
    ) {
      return null;
    }
    return parsed as PendingGuestClaim;
  } catch {
    return null;
  }
}

export function clearPendingGuestClaim(): void {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(PENDING_GUEST_CLAIM_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  if (typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.removeItem(PENDING_GUEST_CLAIM_STORAGE_KEY);
      sessionStorage.removeItem(LEGACY_PENDING_CLINICAL_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}

export function formatClaimRemaining(
  claimExpiresAt: string,
  nowMs: number = Date.now()
): string | null {
  const expiresMs = Date.parse(claimExpiresAt);
  if (!Number.isFinite(expiresMs)) return null;
  const remainingMs = expiresMs - nowMs;
  if (remainingMs <= 0) return null;
  const totalSec = Math.ceil(remainingMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function savePendingCallsign(raw: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const check = validateCallsign(raw);
    if (check.ok) {
      localStorage.setItem(PENDING_CALLSIGN_STORAGE_KEY, check.value);
    } else {
      localStorage.removeItem(PENDING_CALLSIGN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadPendingCallsign(): string | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PENDING_CALLSIGN_STORAGE_KEY);
    if (!raw) return null;
    const check = validateCallsign(raw);
    return check.ok ? check.value : null;
  } catch {
    return null;
  }
}

export function clearPendingCallsign(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(PENDING_CALLSIGN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isGuestClaimExpired(
  claimExpiresAt: string,
  nowMs: number = Date.now()
): boolean {
  const expiresMs = Date.parse(claimExpiresAt);
  if (!Number.isFinite(expiresMs)) return true;
  return nowMs >= expiresMs;
}

export type GuestResultActionState =
  | 'signed_in'
  | 'below_threshold'
  | 'verifying'
  | 'claimable'
  | 'unverified_fallback';

export function resolveGuestResultActionState(args: {
  isSignedIn: boolean;
  charCount: number;
  accuracy: number;
  guestVerifyState: GuestVerifyState;
  nowMs?: number;
}): GuestResultActionState {
  if (args.isSignedIn) return 'signed_in';
  if (args.charCount <= 0 || args.accuracy < BOARD_MIN_ACCURACY) {
    return 'below_threshold';
  }
  if (args.guestVerifyState.status === 'verifying') {
    return 'verifying';
  }
  if (
    args.guestVerifyState.status === 'verified' &&
    args.guestVerifyState.claim &&
    !isGuestClaimExpired(args.guestVerifyState.claim.claimExpiresAt, args.nowMs)
  ) {
    return 'claimable';
  }
  return 'unverified_fallback';
}

export async function startGuestClinicalSession(
  schemeId: SchemeId,
  schemeName?: string
): Promise<GuestStartResult> {
  const client = await getSupabaseClientAsync();
  if (!client || !isSupabaseConfigured()) {
    return { ok: false, error: '当前站点未配置云同步服务' };
  }
  try {
    const dbScheme = toDbScheme(schemeId);
    const cleanName = sanitizeBoardSchemeName(schemeName);
    const rpcArgs: Record<string, unknown> = { p_scheme: dbScheme };
    if (cleanName) {
      rpcArgs.p_scheme_name = cleanName;
    }
    const { data, error } = await client.rpc(
      'start_guest_clinical_session',
      rpcArgs
    );
    const payload = (data || {}) as {
      session_id?: string;
      claim_token?: string;
      week_key?: string;
    };
    if (error || !payload.session_id || !payload.claim_token) {
      return { ok: false, error: error?.message || '无法启动匿名压测锁分' };
    }
    return {
      ok: true,
      sessionId: payload.session_id,
      claimToken: payload.claim_token,
      weekKey: payload.week_key
    };
  } catch {
    return { ok: false, error: '启动匿名压测锁分失败' };
  }
}

export async function finishGuestClinicalSession(args: {
  sessionId: string;
  claimToken: string;
  wpm: number;
  accuracy: number;
  charCount: number;
  telemetry: ClinicalTelemetry;
}): Promise<GuestFinishResult> {
  const client = await getSupabaseClientAsync();
  if (!client || !isSupabaseConfigured()) {
    return { ok: false, error: '当前站点未配置云同步服务' };
  }
  try {
    const { data, error } = await client.rpc('finish_guest_clinical_session', {
      p_session_id: args.sessionId,
      p_claim_token: args.claimToken,
      p_wpm: args.wpm,
      p_accuracy: args.accuracy,
      p_char_count: args.charCount,
      p_telemetry: args.telemetry
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    const payload = (data || {}) as {
      eligible?: boolean;
      is_verified?: boolean;
      claim_expires_at?: string;
      reason?: string;
    };
    return {
      ok: true,
      eligible: Boolean(payload.eligible),
      isVerified: Boolean(payload.is_verified),
      claimExpiresAt: payload.claim_expires_at,
      reason: payload.reason
    };
  } catch {
    return { ok: false, error: '服务端计时验真失败' };
  }
}

export async function claimGuestClinicalSession(
  claimToken: string
): Promise<GuestClaimResult> {
  const client = await getSupabaseClientAsync();
  if (!client || !isSupabaseConfigured()) {
    return { ok: false, claimed: false, error: '当前站点未配置云同步服务' };
  }
  try {
    const { data, error } = await client.rpc('claim_guest_clinical_session', {
      p_claim_token: claimToken
    });
    if (error) {
      return { ok: false, claimed: false, error: error.message };
    }
    const payload = (data || {}) as {
      claimed?: boolean;
      eligible?: boolean;
      session_id?: string;
      scheme?: DbSchemeId;
      week_key?: string;
      wpm?: number;
      accuracy?: number;
      reason?: string;
    };
    if (!payload.claimed) {
      return {
        ok: true,
        claimed: false,
        reason: payload.reason || 'expired_or_already_claimed'
      };
    }
    return {
      ok: true,
      claimed: true,
      eligible: Boolean(payload.eligible ?? true),
      sessionId: payload.session_id,
      schemeId: payload.scheme ? fromDbScheme(payload.scheme) : undefined,
      weekKey: payload.week_key,
      wpm: typeof payload.wpm === 'number' ? payload.wpm : undefined,
      accuracy: typeof payload.accuracy === 'number' ? payload.accuracy : undefined
    };
  } catch {
    return { ok: false, claimed: false, error: '认领成绩失败，请稍后重试' };
  }
}

export async function executePendingGuestClaim(deps: {
  lockRef: { current: boolean };
  load?: () => PendingGuestClaim | null;
  clear?: () => void;
  isExpired?: (iso: string) => boolean;
  claimRpc?: (token: string) => Promise<GuestClaimResult>;
}): Promise<{
  outcome: 'none' | 'locked' | 'expired' | 'claimed' | 'error';
  claim?: PendingGuestClaim;
  result?: GuestClaimResult;
}> {
  const load = deps.load || loadPendingGuestClaim;
  const clear = deps.clear || clearPendingGuestClaim;
  const isExpired = deps.isExpired || isGuestClaimExpired;
  const claimRpc = deps.claimRpc || claimGuestClinicalSession;

  const claim = load();
  if (!claim) {
    return { outcome: 'none' };
  }
  if (isExpired(claim.claimExpiresAt)) {
    clear();
    return { outcome: 'expired', claim };
  }
  if (deps.lockRef.current) {
    return { outcome: 'locked', claim };
  }

  deps.lockRef.current = true;
  try {
    const res = await claimRpc(claim.claimToken);
    if (res.ok && res.claimed) {
      invalidateWeeklyBoardCache();
      clear();
      return { outcome: 'claimed', claim, result: res };
    }
    if (res.ok && !res.claimed) {
      clear();
      return { outcome: 'expired', claim, result: res };
    }
    return { outcome: 'error', claim, result: res };
  } catch {
    return {
      outcome: 'error',
      claim,
      result: { ok: false, claimed: false, error: '认领成绩失败，请稍后重试' }
    };
  } finally {
    deps.lockRef.current = false;
  }
}
