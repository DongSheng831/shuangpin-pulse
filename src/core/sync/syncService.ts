import type { Session, User } from '@supabase/supabase-js';
import { normalizeArchive, saveArchive } from '../memory/db';
import type { UserArchive } from '../memory/types';
import { mergeArchives } from './mergeArchives';
import { getSupabaseClientAsync, isSupabaseConfigured } from './supabaseClient';

export interface SyncAuthState {
  configured: boolean;
  user: User | null;
  session: Session | null;
}

export const EMAIL_SUFFIX_OPTIONS = [
  '@qq.com',
  '@163.com',
  '@gmail.com',
  '@outlook.com',
  '@icloud.com'
] as const;

export const SMART_EMAIL_DOMAINS = [
  '@qq.com',
  '@163.com',
  '@gmail.com',
  '@outlook.com'
] as const;

const LAST_EMAIL_STORAGE_KEY = 'shuangpin_last_email';
const OTP_COOLDOWN_UNTIL_KEY = 'shuangpin_otp_cooldown_until_v1';
export const OTP_COOLDOWN_MS = 60_000;

export function setOtpCooldown(
  nowMs: number = Date.now(),
  durationMs: number = OTP_COOLDOWN_MS
): number {
  const until = nowMs + Math.max(1000, durationMs);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(OTP_COOLDOWN_UNTIL_KEY, String(until));
    } catch {
      // Ignore storage errors
    }
  }
  return Math.ceil(Math.max(1000, durationMs) / 1000);
}

export function getOtpCooldownRemainingSec(nowMs: number = Date.now()): number {
  if (typeof localStorage === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(OTP_COOLDOWN_UNTIL_KEY);
    if (!raw) return 0;
    const until = Number(raw);
    if (!Number.isFinite(until) || until <= nowMs) {
      localStorage.removeItem(OTP_COOLDOWN_UNTIL_KEY);
      return 0;
    }
    return Math.ceil((until - nowMs) / 1000);
  } catch {
    return 0;
  }
}

export function clearOtpCooldown(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(OTP_COOLDOWN_UNTIL_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function formatOtpSendError(rawMessage?: string): {
  message: string;
  isRateLimited: boolean;
} {
  const msg = String(rawMessage || '').trim();
  if (
    /(rate\s*limit|too\s*many\s*requests|over_email_send_rate_limit|daily\s*(limit|quota)|exceeded|quota|429|450|550|security\s*purposes|only\s*request\s*this\s*after)/i.test(
      msg
    )
  ) {
    return {
      message:
        '今日验证通道繁忙，请直接以游客身份继续练习，成绩将暂存本地，稍后登录后可认领',
      isRateLimited: true
    };
  }
  return {
    message: '网络波动，验证码暂未发出，可先以游客身份继续练习，稍后重试',
    isRateLimited: false
  };
}

export function getSmartEmailSuggestions(rawInput: string, limit = 3): string[] {
  const trimmed = rawInput.trim();
  if (!trimmed) return [];
  const atIdx = trimmed.indexOf('@');
  if (atIdx < 0) {
    return SMART_EMAIL_DOMAINS.slice(0, limit);
  }
  const local = trimmed.slice(0, atIdx).trim();
  const domainPart = trimmed.slice(atIdx + 1).trim().toLowerCase();
  if (!local) return [];
  if (
    SMART_EMAIL_DOMAINS.some((d) => d.slice(1) === domainPart) ||
    /^[^.\s]+\.[^.\s]{2,}$/.test(domainPart)
  ) {
    return [];
  }
  return SMART_EMAIL_DOMAINS.filter((d) => d.slice(1).startsWith(domainPart)).slice(
    0,
    limit
  );
}

export function applyEmailSuffix(currentInput: string, suffix: string): string {
  const trimmed = currentInput.trim();
  if (!trimmed) return '';
  const normalizedSuffix = suffix.startsWith('@') ? suffix : `@${suffix}`;
  const atIdx = trimmed.indexOf('@');
  if (atIdx >= 0) {
    const local = trimmed.slice(0, atIdx).trim();
    if (!local) return '';
    return `${local}${normalizedSuffix}`;
  }
  return `${trimmed}${normalizedSuffix}`;
}

export function saveLastLoginEmail(email: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const trimmed = email.trim();
    if (trimmed && trimmed.includes('@')) {
      localStorage.setItem(LAST_EMAIL_STORAGE_KEY, trimmed);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadLastLoginEmail(): string {
  if (typeof localStorage === 'undefined') return '';
  try {
    return localStorage.getItem(LAST_EMAIL_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function maskEmail(email: string | null | undefined): string {
  const trimmed = String(email || '').trim();
  if (!trimmed) return '已脱敏账号';
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0 || atIdx === trimmed.length - 1) return '***';
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  if (!domain) return '***';
  const chars = Array.from(local);
  const prefix = chars.length >= 3 ? chars.slice(0, 2).join('') : chars[0];
  return `${prefix}***@${domain}`;
}

export async function getInitialAuthState(): Promise<SyncAuthState> {
  const client = await getSupabaseClientAsync();
  if (!client) {
    return { configured: false, user: null, session: null };
  }
  try {
    const { data } = await client.auth.getSession();
    return {
      configured: true,
      user: data.session?.user || null,
      session: data.session || null
    };
  } catch {
    return { configured: true, user: null, session: null };
  }
}

export function subscribeAuthChange(
  onChange: (state: SyncAuthState) => void
): () => void {
  if (!isSupabaseConfigured()) return () => {};
  let disposed = false;
  let unsubscribe: (() => void) | null = null;

  void getSupabaseClientAsync().then((client) => {
    if (disposed || !client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      onChange({
        configured: true,
        user: session?.user || null,
        session: session || null
      });
    });
    unsubscribe = () => data.subscription.unsubscribe();
    if (disposed) {
      unsubscribe();
      unsubscribe = null;
    }
  });

  return () => {
    disposed = true;
    if (unsubscribe) {
      unsubscribe();
      unsubscribe = null;
    }
  };
}

export async function sendEmailOtp(
  email: string
): Promise<{ ok: boolean; error?: string; isRateLimited?: boolean }> {
  const client = await getSupabaseClientAsync();
  if (!client) return { ok: false, error: '当前站点未配置云同步服务' };
  try {
    const { error } = await client.auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: true
      }
    });
    if (error) {
      const formatted = formatOtpSendError(error.message);
      return {
        ok: false,
        error: formatted.message,
        isRateLimited: formatted.isRateLimited
      };
    }
    return { ok: true };
  } catch {
    const formatted = formatOtpSendError('network_error');
    return {
      ok: false,
      error: formatted.message,
      isRateLimited: false
    };
  }
}

export async function verifyEmailOtp(
  email: string,
  token: string
): Promise<{ ok: boolean; error?: string }> {
  const client = await getSupabaseClientAsync();
  if (!client) return { ok: false, error: '当前站点未配置云同步服务' };
  const cleanToken = token.replace(/\s+/g, '').trim();
  if (!/^\d{6}$|^\d{8}$/.test(cleanToken)) {
    return { ok: false, error: '请输入 6 位或 8 位数字验证码' };
  }
  const { error } = await client.auth.verifyOtp({
    email: email.trim(),
    token: cleanToken,
    type: 'email'
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function signOutCloud(): Promise<void> {
  const client = await getSupabaseClientAsync();
  if (!client) return;
  try {
    await client.auth.signOut();
  } catch {
    // Ignore signout errors offline
  }
}

export async function deleteCloudArchive(
  userId: string
): Promise<{ ok: boolean; error?: string }> {
  const client = await getSupabaseClientAsync();
  if (!client || !isSupabaseConfigured()) {
    return { ok: false, error: '当前站点未配置云同步服务' };
  }
  try {
    const { error } = await client
      .from('shuangpin_archives')
      .delete()
      .eq('user_id', userId);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch {
    return { ok: false, error: '清空云端档案失败，请检查网络连接' };
  }
}

export async function pullAndMergeArchive(
  userId: string,
  localArchive: UserArchive
): Promise<{ archive: UserArchive; synced: boolean }> {
  const client = await getSupabaseClientAsync();
  if (!client || !isSupabaseConfigured()) {
    return { archive: localArchive, synced: false };
  }

  try {
    const { data, error } = await client
      .from('shuangpin_archives')
      .select('archive_data')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      return { archive: localArchive, synced: false };
    }

    const merged = data?.archive_data
      ? mergeArchives(localArchive, normalizeArchive(data.archive_data as Partial<UserArchive>))
      : localArchive;

    await saveArchive(merged);
    await pushArchive(userId, merged);
    return { archive: merged, synced: true };
  } catch {
    return { archive: localArchive, synced: false };
  }
}

export async function pushArchive(
  userId: string,
  archive: UserArchive
): Promise<boolean> {
  const client = await getSupabaseClientAsync();
  if (!client || !isSupabaseConfigured()) return false;
  try {
    const { error } = await client.from('shuangpin_archives').upsert(
      {
        user_id: userId,
        schema_version: 2,
        archive_data: archive
      },
      { onConflict: 'user_id' }
    );
    return !error;
  } catch {
    return false;
  }
}
