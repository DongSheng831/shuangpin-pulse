import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildClinicalPassage,
  clearPendingGuestClaim,
  computeIkiTelemetry,
  executePendingGuestClaim,
  formatIssueLabel,
  fromDbScheme,
  getCurrentShanghaiWeekKey,
  isGuestClaimExpired,
  loadPendingGuestClaim,
  predictWeeklyRank,
  resolveGuestResultActionState,
  savePendingGuestClaim,
  toDbScheme,
  validateCallsign,
  type PendingGuestClaim
} from '../src/core/leaderboard/clinicalService';
import { parseTextToTokens } from '../src/core/pinyin/encoder';
import { getScheme } from '../src/core/schemes/registry';
import { maskEmail } from '../src/core/sync/syncService';

describe('Clinical Stress Test & Weekly Steadiness Board', () => {
  it('maps frontend SchemeId to exact Supabase DB scheme names bidirectionally', () => {
    expect(toDbScheme('zrm')).toBe('ziranma');
    expect(toDbScheme('xiaohe')).toBe('xiaohe');
    expect(toDbScheme('ms')).toBe('ms');
    expect(toDbScheme('sogou')).toBe('sougou');
    expect(toDbScheme('abc')).toBe('abc');

    expect(fromDbScheme('ziranma')).toBe('zrm');
    expect(fromDbScheme('xiaohe')).toBe('xiaohe');
    expect(fromDbScheme('ms')).toBe('ms');
    expect(fromDbScheme('sougou')).toBe('sogou');
    expect(fromDbScheme('abc')).toBe('abc');
  });

  it('computes Asia/Shanghai ISO week keys and formats editorial issue headers', () => {
    const dec17 = new Date('2026-12-17T05:16:45+08:00');
    const wk = getCurrentShanghaiWeekKey(dec17);
    expect(wk).toBe('2026-W51');
    expect(formatIssueLabel(wk, 'zrm')).toBe('ISSUE 2026·W51 / ZIRANMA');
    expect(formatIssueLabel(wk, 'sogou')).toBe('ISSUE 2026·W51 / SOGOU');

    // UTC Sunday 20:00 is Monday 04:00 in Asia/Shanghai -> rolls over to next week
    const utcSundayNight = new Date('2026-12-20T20:00:00Z');
    expect(getCurrentShanghaiWeekKey(utcSundayNight)).toBe('2026-W52');
  });

  it('computes IKI telemetry (mean, std, min, sample_count, blur_count)', () => {
    expect(computeIkiTelemetry([], 2)).toEqual({
      mean_iki: 0,
      std_iki: 0,
      min_iki: 0,
      sample_count: 0,
      blur_count: 2
    });

    expect(computeIkiTelemetry([120, 120, 120], 0)).toEqual({
      mean_iki: 120,
      std_iki: 0,
      min_iki: 120,
      sample_count: 3,
      blur_count: 0
    });

    const stats = computeIkiTelemetry([100, 140, 180, 220], 1);
    expect(stats.mean_iki).toBe(160);
    expect(stats.min_iki).toBe(100);
    expect(stats.sample_count).toBe(4);
    expect(stats.blur_count).toBe(1);
    expect(stats.std_iki).toBeCloseTo(44.72, 2);
  });

  it('validates leaderboard callsign length between 2 and 16 characters', () => {
    expect(validateCallsign(' ').ok).toBe(false);
    expect(validateCallsign('A').ok).toBe(false);
    expect(validateCallsign('  AB  ')).toEqual({ ok: true, value: 'AB' });
    expect(validateCallsign('双拼老手').ok).toBe(true);
    expect(validateCallsign('一二三四五六七八九十一二三四五六').ok).toBe(true);
    expect(validateCallsign('一二三四五六七八九十一二三四五六七').ok).toBe(false);
  });

  it('builds a long clinical passage that tokenizes cleanly for typing', () => {
    const passage = buildClinicalPassage();
    const tokens = parseTextToTokens(passage.text, getScheme('zrm'));
    const hanCount = tokens.filter((t) => t.isHan).length;
    expect(hanCount).toBeGreaterThanOrEqual(400);
  });

  it('masks email addresses strictly while preserving domain and minimal prefix', () => {
    expect(maskEmail('abcdef@gmail.com')).toBe('ab***@gmail.com');
    expect(maskEmail('abc@163.com')).toBe('ab***@163.com');
    expect(maskEmail('ab@qq.com')).toBe('a***@qq.com');
    expect(maskEmail('a@qq.com')).toBe('a***@qq.com');
    expect(maskEmail('')).toBe('已脱敏账号');
    expect(maskEmail(null)).toBe('已脱敏账号');
    expect(maskEmail('invalid-email')).toBe('***');
  });

  it('predicts weekly rank accurately according to WPM desc then accuracy desc', () => {
    expect(predictWeeklyRank([], 95, 96)).toBeNull();

    const board = [
      { wpm: 120, accuracy: 99.5 },
      { wpm: 110, accuracy: 98.0 },
      { wpm: 110, accuracy: 95.0 },
      { wpm: 92, accuracy: 93.0 }
    ];
    expect(predictWeeklyRank(board, 125, 94)).toBe(1);
    expect(predictWeeklyRank(board, 110, 96.5)).toBe(3);
    expect(predictWeeklyRank(board, 110, 95.0)).toBe(3);
    expect(predictWeeklyRank(board, 80, 92.0)).toBe(5);
  });
});

describe('Guest 60s Claim Token & Expiration Flow', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function installMockSessionStorage() {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      }
    };
    vi.stubGlobal('sessionStorage', mockStorage);
    return store;
  }

  const sampleClaim: PendingGuestClaim = {
    claimToken: 'a'.repeat(48),
    schemeId: 'zrm',
    weekKey: '2026-W51',
    wpm: 108,
    accuracy: 96.4,
    charCount: 108,
    claimExpiresAt: '2026-12-19T06:00:00.000Z'
  };

  it('saves, loads, validates, and clears pending guest claim in sessionStorage', () => {
    const store = installMockSessionStorage();
    store.set('shuangpin_pulse_pending_clinical_v1', '{"legacy":true}');

    expect(loadPendingGuestClaim()).toBeNull();
    savePendingGuestClaim(sampleClaim);
    expect(loadPendingGuestClaim()).toEqual(sampleClaim);

    // Invalid JSON or missing required fields returns null
    store.set('shuangpin_pulse_guest_claim_v1', '{bad json');
    expect(loadPendingGuestClaim()).toBeNull();

    store.set(
      'shuangpin_pulse_guest_claim_v1',
      JSON.stringify({ claimToken: '', schemeId: 'zrm' })
    );
    expect(loadPendingGuestClaim()).toBeNull();

    savePendingGuestClaim(sampleClaim);
    clearPendingGuestClaim();
    expect(loadPendingGuestClaim()).toBeNull();
    expect(store.has('shuangpin_pulse_pending_clinical_v1')).toBe(false);
  });

  it('evaluates 15-minute claim expiration accurately', () => {
    const expiresAt = '2026-12-19T06:15:00.000Z';
    const beforeExpiry = Date.parse('2026-12-19T06:14:59.000Z');
    const exactExpiry = Date.parse('2026-12-19T06:15:00.000Z');
    const afterExpiry = Date.parse('2026-12-19T06:15:01.000Z');

    expect(isGuestClaimExpired(expiresAt, beforeExpiry)).toBe(false);
    expect(isGuestClaimExpired(expiresAt, exactExpiry)).toBe(true);
    expect(isGuestClaimExpired(expiresAt, afterExpiry)).toBe(true);
    expect(isGuestClaimExpired('not-a-date', beforeExpiry)).toBe(true);
  });

  it('resolves guest result action states including offline/unverified fallback', () => {
    const nowMs = Date.parse('2026-12-19T05:50:00.000Z');
    expect(
      resolveGuestResultActionState({
        isSignedIn: true,
        charCount: 100,
        accuracy: 98,
        guestVerifyState: { status: 'idle' },
        nowMs
      })
    ).toBe('signed_in');

    expect(
      resolveGuestResultActionState({
        isSignedIn: false,
        charCount: 100,
        accuracy: 89.99,
        guestVerifyState: { status: 'idle' },
        nowMs
      })
    ).toBe('below_threshold');

    expect(
      resolveGuestResultActionState({
        isSignedIn: false,
        charCount: 100,
        accuracy: 95,
        guestVerifyState: { status: 'verifying' },
        nowMs
      })
    ).toBe('verifying');

    expect(
      resolveGuestResultActionState({
        isSignedIn: false,
        charCount: 100,
        accuracy: 95,
        guestVerifyState: { status: 'verified', claim: sampleClaim },
        nowMs
      })
    ).toBe('claimable');

    expect(
      resolveGuestResultActionState({
        isSignedIn: false,
        charCount: 100,
        accuracy: 95,
        guestVerifyState: { status: 'unverified', reason: 'offline_or_start_failed' },
        nowMs
      })
    ).toBe('unverified_fallback');

    expect(
      resolveGuestResultActionState({
        isSignedIn: false,
        charCount: 100,
        accuracy: 95,
        guestVerifyState: { status: 'verified', claim: sampleClaim },
        nowMs: Date.parse('2026-12-19T06:01:00.000Z')
      })
    ).toBe('unverified_fallback');
  });

  it('prevents duplicate claims, clears expired tokens, and preserves token on transient error', async () => {
    installMockSessionStorage();

    // 1. Concurrent lock prevents duplicate RPC invocation
    savePendingGuestClaim(sampleClaim);
    const lockRef = { current: true };
    const claimSpy = vi.fn();
    const lockedRes = await executePendingGuestClaim({
      lockRef,
      isExpired: () => false,
      claimRpc: claimSpy
    });
    expect(lockedRes.outcome).toBe('locked');
    expect(claimSpy).not.toHaveBeenCalled();

    // 2. Client-side expired token is cleared without calling RPC
    lockRef.current = false;
    const expiredRes = await executePendingGuestClaim({
      lockRef,
      isExpired: () => true,
      claimRpc: claimSpy
    });
    expect(expiredRes.outcome).toBe('expired');
    expect(claimSpy).not.toHaveBeenCalled();
    expect(loadPendingGuestClaim()).toBeNull();

    // 3. Transient network error keeps token and releases lock for retry
    savePendingGuestClaim(sampleClaim);
    const errRes = await executePendingGuestClaim({
      lockRef,
      isExpired: () => false,
      claimRpc: async () => ({ ok: false, claimed: false, error: 'network_error' })
    });
    expect(errRes.outcome).toBe('error');
    expect(lockRef.current).toBe(false);
    expect(loadPendingGuestClaim()).toEqual(sampleClaim);

    // 4. Server expired/already claimed clears token
    const serverExpiredRes = await executePendingGuestClaim({
      lockRef,
      isExpired: () => false,
      claimRpc: async () => ({
        ok: true,
        claimed: false,
        reason: 'expired_or_already_claimed'
      })
    });
    expect(serverExpiredRes.outcome).toBe('expired');
    expect(lockRef.current).toBe(false);
    expect(loadPendingGuestClaim()).toBeNull();

    // 5. Successful claim clears token and releases lock
    savePendingGuestClaim(sampleClaim);
    const successRes = await executePendingGuestClaim({
      lockRef,
      isExpired: () => false,
      claimRpc: async () => ({ ok: true, claimed: true, eligible: true })
    });
    expect(successRes.outcome).toBe('claimed');
    expect(lockRef.current).toBe(false);
    expect(loadPendingGuestClaim()).toBeNull();
  });
});
