import { describe, expect, it } from 'vitest';
import {
  isGoogleVoice,
  isValidAudioResponse,
  scoreZhVoice,
  selectBestDomesticZhVoice
} from '../src/core/audio/speechEngine';
import {
  buildDiagnosticPersona,
  computePosterMetrics
} from '../src/core/export/diagnosticPersona';
import { createDefaultArchive } from '../src/core/memory/db';
import { getScheme } from '../src/core/schemes/registry';

describe('Milestone 2.5 Experience Polish', () => {
  it('hard-blocks Google online voices and prioritizes Microsoft female / local zh-CN voices', () => {
    const google = {
      name: 'Google 普通话（中国大陆）',
      lang: 'zh-CN',
      localService: false
    };
    const xiaoxiao = {
      name: 'Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)',
      lang: 'zh-CN',
      localService: false
    };
    const huihui = {
      name: 'Microsoft Huihui - Chinese (Simplified, PRC)',
      lang: 'zh-CN',
      localService: true
    };
    const tingting = {
      name: 'Tingting',
      lang: 'zh-CN',
      localService: true
    };
    const zhTwLocal = {
      name: 'Meijia',
      lang: 'zh-TW',
      localService: true
    };

    expect(isGoogleVoice(google)).toBe(true);
    expect(scoreZhVoice(google).score).toBe(-1);
    expect(selectBestDomesticZhVoice([google])).toBeNull();

    // Priority 1: Microsoft female voices beat Google and local voices
    expect(selectBestDomesticZhVoice([google, tingting, huihui, xiaoxiao])).toEqual(
      xiaoxiao
    );

    // Priority 2: Local zh-CN voice (macOS Tingting) selected when no Microsoft voice exists
    expect(selectBestDomesticZhVoice([google, zhTwLocal, tingting])).toEqual(
      tingting
    );

    // Fallback: Local zh* voice selected over Google
    expect(selectBestDomesticZhVoice([google, zhTwLocal])).toEqual(zhTwLocal);
  });

  it('rejects SPA text/html or tiny blobs in isValidAudioResponse to guarantee local voice fallback', () => {
    const htmlResp = new Response('<html></html>', {
      status: 200,
      headers: { 'Content-Type': 'text/html' }
    });
    expect(isValidAudioResponse(htmlResp, 512)).toBe(false);

    const tinyAudioResp = new Response('', {
      status: 200,
      headers: { 'Content-Type': 'audio/mpeg' }
    });
    expect(isValidAudioResponse(tinyAudioResp, 32)).toBe(false);

    const validAudioResp = new Response('', {
      status: 200,
      headers: { 'Content-Type': 'audio/mpeg' }
    });
    expect(isValidAudioResponse(validAudioResp, 2048)).toBe(true);
  });

  it('generates 2-line pop-magazine headlines, encouragement quotes, and 3D keycap highlight', () => {
    const zrm = getScheme('zrm');

    const fresh = createDefaultArchive();
    const freshPersona = buildDiagnosticPersona(fresh, zrm);
    expect(freshPersona.headlineLine1).toBe('今天也要');
    expect(freshPersona.headlineLine2).toContain('双拼');

    const nasal = createDefaultArchive();
    nasal.dailyHistory['2026-12-16'] = {
      sessions: 1,
      chars: 60,
      correct: 50,
      wrong: 10,
      wpmSum: 45
    };
    nasal.phoneticDiagStats.nasal.count = 8;
    const nasalPersona = buildDiagnosticPersona(nasal, zrm);
    expect(nasalPersona.headlineLine1).toBe('嘴比手诚实');
    expect(nasalPersona.headlineLine2).toBe('稳住前后鼻！');
    expect(nasalPersona.encouragementLine1).toContain('前后鼻音');

    const slip = createDefaultArchive();
    slip.dailyHistory['2026-12-16'] = {
      sessions: 1,
      chars: 80,
      correct: 70,
      wrong: 10,
      wpmSum: 75
    };
    slip.motorDiagStatsByScheme.zrm.adjacent.count = 7;
    slip.keyStatsByScheme.zrm = {
      t: { ok: 3, err: 5, totalMs: 4200, count: 8 },
      a: { ok: 20, err: 0, totalMs: 4000, count: 20 }
    };
    const slipPersona = buildDiagnosticPersona(slip, zrm);
    expect(slipPersona.headlineLine1).toBe('拼音真王者');
    expect(slipPersona.headlineLine2).toBe('指尖偶手滑！');

    const metrics = computePosterMetrics(slip, zrm);
    expect(metrics.highlightKey.letter).toBe('T');

    const master = createDefaultArchive();
    master.dailyHistory['2026-12-16'] = {
      sessions: 1,
      chars: 100,
      correct: 98,
      wrong: 2,
      wpmSum: 90
    };
    master.motorDiagStatsByScheme.zrm.adjacent.count = 1;
    const masterPersona = buildDiagnosticPersona(master, zrm);
    expect(masterPersona.headlineLine1).toBe('零误盲打王');
    expect(masterPersona.headlineLine2).toBe('今天闪亮登场！');
  });
});
