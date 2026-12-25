import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  checkSlidingWindowLimit,
  resetRateLimitStores,
  resolveClientIpHash
} from '../api/_rateLimit';
import {
  importWithRecovery,
  isChunkLoadError
} from '../src/components/AppErrorBoundary';
import { CONTACT_INFO } from '../src/core/contact';
import {
  isPasteOrDropInputType,
  MAX_BURST_KEYS_PER_INPUT,
  parseMobileInputValue
} from '../src/core/input/mobileInput';
import { handleAiDiagnoseRequest } from '../api/ai-diagnose';
import { handleGenerateRequest } from '../api/generate';
import { handleTtsRequest } from '../api/tts';
import { handleWeeklyBoardRequest } from '../api/weekly-board';
import { runMentorDiagnosis } from '../src/core/ai/mentorRouter';
import { createDefaultByokConfig } from '../src/core/ai/types';
import {
  getEdgeTtsCircuitState,
  requestEdgeTtsAudio,
  resetEdgeTtsState,
  setEdgeTtsDegradeListener
} from '../src/core/audio/speechEngine';
import { analyzeSessionKinetics } from '../src/core/diagnosis/kinetics';
import { buildDiagnosisTelemetry } from '../src/core/ai/telemetry';
import { validateClinicalRunIntegrity } from '../src/core/leaderboard/antiCheat';
import {
  fetchWeeklySteadinessBoard,
  invalidateWeeklyBoardCache
} from '../src/core/leaderboard/clinicalService';
import { createDefaultArchive } from '../src/core/memory/db';
import { getScheme } from '../src/core/schemes/registry';
import {
  clearOtpCooldown,
  formatOtpSendError,
  getOtpCooldownRemainingSec,
  setOtpCooldown
} from '../src/core/sync/syncService';

function installMockStorage() {
  const localMap = new Map<string, string>();
  const sessionMap = new Map<string, string>();
  const makeStore = (m: Map<string, string>) => ({
    get length() {
      return m.size;
    },
    key: (i: number) => Array.from(m.keys())[i] ?? null,
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => {
      m.set(k, String(v));
    },
    removeItem: (k: string) => {
      m.delete(k);
    }
  });
  vi.stubGlobal('localStorage', makeStore(localMap));
  vi.stubGlobal('sessionStorage', makeStore(sessionMap));
  return { localMap, sessionMap };
}

describe('High-Concurrency Guardrails, Anti-Cheat & Resilience', () => {
  afterEach(() => {
    resetRateLimitStores();
    resetEdgeTtsState();
    setEdgeTtsDegradeListener(null);
    invalidateWeeklyBoardCache();
    vi.unstubAllGlobals();
  });

  it('persists 60s OTP cooldown across reloads and formats Resend/Supabase rate-limit errors kindly', () => {
    installMockStorage();
    const t0 = 1_700_000_000_000;
    expect(getOtpCooldownRemainingSec(t0)).toBe(0);

    const sec = setOtpCooldown(t0);
    expect(sec).toBe(60);
    expect(getOtpCooldownRemainingSec(t0 + 15_000)).toBe(45);
    expect(getOtpCooldownRemainingSec(t0 + 60_001)).toBe(0);

    setOtpCooldown(t0);
    clearOtpCooldown();
    expect(getOtpCooldownRemainingSec(t0 + 1000)).toBe(0);

    const rateErr = formatOtpSendError('Email rate limit exceeded (429)');
    expect(rateErr.isRateLimited).toBe(true);
    expect(rateErr.message).toContain('今日验证通道繁忙');
    expect(rateErr.message).toContain('游客身份继续练习');

    const dailyErr = formatOtpSendError('Daily quota exceeded for Resend');
    expect(dailyErr.isRateLimited).toBe(true);

    const netErr = formatOtpSendError('Failed to fetch');
    expect(netErr.isRateLimited).toBe(false);
    expect(netErr.message).toContain('游客身份继续练习');
  });

  it('enforces sliding-window rate limits on /api/ai-diagnose, /api/generate, and /api/tts', async () => {
    const w1 = checkSlidingWindowLimit('k1', 60_000, 2, 1000);
    const w2 = checkSlidingWindowLimit('k1', 60_000, 2, 2000);
    const w3 = checkSlidingWindowLimit('k1', 60_000, 2, 3000);
    expect(w1.allowed).toBe(true);
    expect(w2.allowed).toBe(true);
    expect(w3.allowed).toBe(false);
    expect(w3.retryAfterSec).toBeGreaterThan(0);

    const env = {
      AI_API_KEY: 'test-key',
      AI_BURST_LIMIT: '1',
      AI_BURST_WINDOW_SEC: '60',
      TTS_BURST_LIMIT: '2',
      TTS_BURST_WINDOW_SEC: '60'
    };

    // First /api/generate hits upstream (mocked via invalid local URL or fetch? Wait: use /api/ai-diagnose with burst=1)
    const diagReq1 = new Request('https://shuangpinpulse.cc/api/ai-diagnose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '1.2.3.4' },
      body: JSON.stringify({ prompt: 'test' })
    });
    const diagReq2 = new Request('https://shuangpinpulse.cc/api/ai-diagnose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '1.2.3.4' },
      body: JSON.stringify({ prompt: 'test' })
    });
    await handleAiDiagnoseRequest(diagReq1, env);
    const diagLimited = await handleAiDiagnoseRequest(diagReq2, env);
    expect(diagLimited.status).toBe(200);
    const diagJson = (await diagLimited.json()) as {
      available: boolean;
      fallbackReason: string;
    };
    expect(diagJson.available).toBe(false);
    expect(diagJson.fallbackReason).toBe('rate_limited');

    const genReq1 = new Request('https://shuangpinpulse.cc/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '5.6.7.8' },
      body: JSON.stringify({ prompt: 'test' })
    });
    const genReq2 = new Request('https://shuangpinpulse.cc/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '5.6.7.8' },
      body: JSON.stringify({ prompt: 'test' })
    });
    await handleGenerateRequest(genReq1, env);
    const genLimited = await handleGenerateRequest(genReq2, env);
    expect(genLimited.status).toBe(429);
    expect(genLimited.headers.get('Retry-After')).toBeTruthy();

    // /api/tts rejects non-Han or long text and rate-limits bursts
    const badTts = await handleTtsRequest(
      new Request('https://shuangpinpulse.cc/api/tts?text=hello'),
      env
    );
    expect(badTts.status).toBe(400);

    const tts1 = await handleTtsRequest(
      new Request('https://shuangpinpulse.cc/api/tts?text=%E6%B8%85', {
        headers: { 'cf-connecting-ip': '9.9.9.9' }
      }),
      env
    );
    expect(tts1.status).toBe(503);
    await handleTtsRequest(
      new Request('https://shuangpinpulse.cc/api/tts?text=%E6%B8%85', {
        headers: { 'cf-connecting-ip': '9.9.9.9' }
      }),
      env
    );
    const tts3 = await handleTtsRequest(
      new Request('https://shuangpinpulse.cc/api/tts?text=%E6%B8%85', {
        headers: { 'cf-connecting-ip': '9.9.9.9' }
      }),
      env
    );
    expect(tts3.status).toBe(429);
  });

  it('silently degrades mentorRouter to L3 local engine and speechEngine /api/tts on 429/503', async () => {
    const zrm = getScheme('zrm');
    const archive = createDefaultArchive();
    const kinetics = analyzeSessionKinetics([
      { char: '清', code: 'qk', ms: 420, startLatency: 250, intraLatency: 170 }
    ]);
    const telemetry = buildDiagnosisTelemetry({
      archive,
      scheme: zrm,
      wpm: 80,
      acc: 95,
      charCount: 60,
      wrongCount: 2,
      kinetics,
      errorSamples: []
    });

    const card = await runMentorDiagnosis({
      telemetry,
      scheme: zrm,
      byokConfig: createDefaultByokConfig(),
      fetchImpl: async () => new Response('Too Many Requests', { status: 429 })
    });
    expect(card.source).toBe('l3_local');
    expect(card.targetedDrillText.length).toBeGreaterThan(20);

    const notices: string[] = [];
    setEdgeTtsDegradeListener((msg) => notices.push(msg));

    const res429 = await requestEdgeTtsAudio('清', {
      fetchImpl: async () => new Response('rate limited', { status: 429 }),
      nowMs: 1000
    });
    expect(res429.ok).toBe(false);
    expect(notices.length).toBe(1);
    expect(getEdgeTtsCircuitState().cooldownUntilMs).toBeGreaterThan(1000);

    resetEdgeTtsState();
    const res503 = await requestEdgeTtsAudio('风', {
      fetchImpl: async () => new Response('unavailable', { status: 503 })
    });
    expect(res503.ok).toBe(false);
    expect(getEdgeTtsCircuitState().disabledForSession).toBe(true);
  });

  it('caches weekly board responses in edge handler, memory, and sessionStorage with active invalidation', async () => {
    installMockStorage();
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key-test');

    let calls = 0;
    const mockFetch: typeof fetch = async () => {
      calls += 1;
      return new Response(
        JSON.stringify({
          ok: true,
          configured: true,
          entries: [
            {
              rank_no: 1,
              callsign: '墨影',
              scheme: 'ziranma',
              week_key: '2026-W51',
              wpm: 118,
              accuracy: 98.5,
              submitted_at: '2026-12-21T02:00:00.000Z'
            }
          ]
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const first = await fetchWeeklySteadinessBoard('zrm', '2026-W51', {
      fetchImpl: mockFetch,
      nowMs: 10_000
    });
    const second = await fetchWeeklySteadinessBoard('zrm', '2026-W51', {
      fetchImpl: mockFetch,
      nowMs: 30_000
    });
    expect(first.ok).toBe(true);
    expect(second.entries).toEqual(first.entries);
    expect(calls).toBe(1);

    invalidateWeeklyBoardCache('zrm', '2026-W51');
    await fetchWeeklySteadinessBoard('zrm', '2026-W51', {
      fetchImpl: mockFetch,
      nowMs: 31_000
    });
    expect(calls).toBe(2);

    const edgeResp = await handleWeeklyBoardRequest(
      new Request(
        'https://shuangpinpulse.cc/api/weekly-board?scheme=ziranma&week=2026-W51'
      ),
      {
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_ANON_KEY: 'anon-key-test'
      },
      async () =>
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
    );
    expect(edgeResp.status).toBe(200);
    expect(edgeResp.headers.get('Cache-Control')).toContain('s-maxage=90');

    vi.unstubAllEnvs();
  });

  it('filters superhuman speed and robotic IKI patterns while allowing fast human runs', () => {
    expect(
      validateClinicalRunIntegrity({
        wpm: 145,
        accuracy: 97.5,
        charCount: 145,
        telemetry: {
          mean_iki: 206,
          std_iki: 48,
          min_iki: 55,
          sample_count: 289,
          blur_count: 0
        }
      }).valid
    ).toBe(true);

    // Superhuman WPM (> 200)
    expect(
      validateClinicalRunIntegrity({
        wpm: 240,
        accuracy: 99,
        charCount: 240,
        telemetry: {
          mean_iki: 125,
          std_iki: 30,
          min_iki: 40,
          sample_count: 470,
          blur_count: 0
        }
      }).valid
    ).toBe(false);

    // Robotic near-zero min_iki (< 5ms)
    expect(
      validateClinicalRunIntegrity({
        wpm: 120,
        accuracy: 98,
        charCount: 120,
        telemetry: {
          mean_iki: 240,
          std_iki: 35,
          min_iki: 1.2,
          sample_count: 230,
          blur_count: 0
        }
      }).valid
    ).toBe(false);

    // Robotic constant cadence (std_iki < 12ms)
    expect(
      validateClinicalRunIntegrity({
        wpm: 120,
        accuracy: 98,
        charCount: 120,
        telemetry: {
          mean_iki: 240,
          std_iki: 5,
          min_iki: 220,
          sample_count: 230,
          blur_count: 0
        }
      }).valid
    ).toBe(false);

    // Insufficient keystroke samples
    expect(
      validateClinicalRunIntegrity({
        wpm: 100,
        accuracy: 98,
        charCount: 100,
        telemetry: {
          mean_iki: 250,
          std_iki: 40,
          min_iki: 80,
          sample_count: 30,
          blur_count: 0
        }
      }).valid
    ).toBe(false);
  });

  it('prefers cf-connecting-ip, supports sb_publishable keys on weekly-board, and allows 2-4 char shuangpin bursts', async () => {
    const h1 = await resolveClientIpHash(
      new Request('https://shuangpinpulse.cc/api/tts', {
        headers: {
          'cf-connecting-ip': '203.0.113.10',
          'x-forwarded-for': '198.51.100.1'
        }
      }),
      '2026-12-21',
      {}
    );
    const h2 = await resolveClientIpHash(
      new Request('https://shuangpinpulse.cc/api/tts', {
        headers: {
          'cf-connecting-ip': '203.0.113.10',
          'x-forwarded-for': '198.51.100.99'
        }
      }),
      '2026-12-21',
      {}
    );
    expect(h1).toBe(h2);

    let capturedAuth: string | undefined;
    const wbResp = await handleWeeklyBoardRequest(
      new Request(
        'https://shuangpinpulse.cc/api/weekly-board?scheme=ziranma&week=2026-W51'
      ),
      {
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_ANON_KEY: 'sb_publishable_test_key'
      },
      async (_url, init) => {
        const hdrs = (init?.headers || {}) as Record<string, string>;
        capturedAuth = hdrs.Authorization;
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
    );
    expect(wbResp.status).toBe(200);
    expect(capturedAuth).toBeUndefined();

    expect(isPasteOrDropInputType('insertFromPaste')).toBe(true);
    expect(isPasteOrDropInputType('insertFromDrop')).toBe(true);
    expect(isPasteOrDropInputType('insertReplacementText')).toBe(false);
    expect(MAX_BURST_KEYS_PER_INPUT).toBe(8);

    // 4-char shuangpin phrase = 8 keys -> allowed within MAX_BURST_KEYS_PER_INPUT
    const fourCharBurst = parseMobileInputValue('qkfgmhvg', false);
    expect(fourCharBurst.kind).toBe('keys');
    if (fourCharBurst.kind === 'keys') {
      expect(fourCharBurst.keys.length).toBeLessThanOrEqual(
        MAX_BURST_KEYS_PER_INPUT
      );
    }
  });

  it('detects stale chunk errors, retries transient dynamic imports, and exposes feedback contact info', async () => {
    expect(
      isChunkLoadError(new Error('Failed to fetch dynamically imported module'))
    ).toBe(true);
    expect(
      isChunkLoadError(new Error("'text/html' is not a valid JavaScript MIME type"))
    ).toBe(true);
    expect(isChunkLoadError(new Error('Network offline'))).toBe(false);

    let attempts = 0;
    const recovered = await importWithRecovery(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('Transient socket reset');
      return { ok: true };
    }, 10);
    expect(attempts).toBe(2);
    expect(recovered).toEqual({ ok: true });

    expect(CONTACT_INFO.qq).toBe('3143721662');
    expect(CONTACT_INFO.email).toBe('Risingsun831@163.com');
    expect(CONTACT_INFO.qqQrPath).toBe('/qq-contact.jpg');
  });
});
