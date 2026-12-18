import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getVoiceSpeechParams,
  isGoogleVoice,
  isMicrosoftNaturalVoice,
  isSpeechSynthesisSupported,
  scoreZhVoice,
  selectBestDomesticZhVoice,
  teacherAudio
} from '../src/core/audio/speechEngine';
import {
  buildDiagnosticPersona,
  computePosterMetrics
} from '../src/core/export/diagnosticPersona';
import { createDefaultArchive } from '../src/core/memory/db';
import { getScheme } from '../src/core/schemes/registry';

describe('Milestone 2.5 Experience Polish', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('hard-blocks Google voices and prioritizes Microsoft Natural > Apple Tingting > local zh-CN voices', () => {
    const google = {
      name: 'Google 普通话（中国大陆）',
      lang: 'zh-CN',
      localService: false
    };
    const xiaoxiaoNatural = {
      name: 'Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)',
      lang: 'zh-CN',
      localService: false
    };
    const xiaoyiNatural = {
      name: 'Microsoft Xiaoyi Online (Natural) - Chinese (Mainland)',
      lang: 'zh-CN',
      localService: false
    };
    const yaoyao = {
      name: 'Microsoft Yaoyao - Chinese (Simplified, PRC)',
      lang: 'zh-CN',
      localService: true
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

    // Tier 1: Microsoft Xiaoxiao Natural beats Xiaoyi, Tingting, Yaoyao, Huihui, Google
    expect(
      selectBestDomesticZhVoice([google, tingting, huihui, yaoyao, xiaoyiNatural, xiaoxiaoNatural])
    ).toEqual(xiaoxiaoNatural);

    // Tier 2: Apple Tingting beats Windows local Yaoyao / Huihui
    expect(selectBestDomesticZhVoice([google, huihui, yaoyao, tingting])).toEqual(
      tingting
    );

    // Tier 3: Windows Yaoyao beats Huihui; Meijia serves as zh-TW fallback
    expect(selectBestDomesticZhVoice([google, huihui, yaoyao])).toEqual(yaoyao);
    expect(selectBestDomesticZhVoice([google, zhTwLocal])).toEqual(zhTwLocal);

    // Prosody tuning by voice type
    expect(isMicrosoftNaturalVoice(xiaoxiaoNatural)).toBe(true);
    expect(getVoiceSpeechParams(xiaoxiaoNatural)).toEqual({
      rate: 0.96,
      pitch: 1.02
    });
    expect(getVoiceSpeechParams(huihui)).toEqual({
      rate: 0.92,
      pitch: 1.05
    });
    expect(getVoiceSpeechParams(huihui, true)).toEqual({
      rate: 0.72,
      pitch: 1.05
    });
  });

  it('speaks twice with 30ms post-cancel buffer, 280ms gap, and session cancellation', () => {
    vi.useFakeTimers();
    const spoken: Array<{ text: string; rate: number; pitch: number; volume?: number; onend?: (() => void) | null }> = [];
    const cancelSpy = vi.fn();
    const resumeSpy = vi.fn();

    class MockUtterance {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice: SpeechSynthesisVoice | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance);
    vi.stubGlobal('window', {
      speechSynthesis: {
        getVoices: () => [
          {
            name: 'Microsoft Xiaoxiao Online (Natural)',
            lang: 'zh-CN',
            localService: false
          }
        ],
        speak: (u: MockUtterance) => {
          spoken.push(u);
        },
        cancel: cancelSpy,
        resume: resumeSpy
      }
    });

    teacherAudio.loadVoice();
    teacherAudio.unlock();
    expect(spoken.length).toBe(1);
    expect(spoken[0].volume).toBe(0);

    spoken.length = 0;
    teacherAudio.speakTwiceImmediate('旧');
    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(spoken.length).toBe(0);

    // 30ms anti-clip buffer -> pass 1
    vi.advanceTimersByTime(30);
    expect(spoken.length).toBe(1);
    expect(spoken[0].text).toBe('旧');
    expect(spoken[0].rate).toBe(0.96);
    expect(spoken[0].pitch).toBe(1.02);

    // Trigger onend -> 280ms natural pause -> pass 2
    spoken[0].onend?.();
    vi.advanceTimersByTime(279);
    expect(spoken.length).toBe(1);
    vi.advanceTimersByTime(1);
    expect(spoken.length).toBe(2);
    expect(spoken[1].text).toBe('旧');

    // Interrupting mid-gap cancels pending pass 2 cleanly
    spoken.length = 0;
    teacherAudio.speakTwiceImmediate('新');
    vi.advanceTimersByTime(30);
    expect(spoken.length).toBe(1);
    spoken[0].onend?.();
    vi.advanceTimersByTime(100);
    teacherAudio.stop();
    vi.advanceTimersByTime(300);
    expect(spoken.length).toBe(1);
  });

  it('degrades silently when speechSynthesis is unavailable (Android WebView / WeChat fallback)', () => {
    vi.stubGlobal('window', {});
    expect(isSpeechSynthesisSupported()).toBe(false);
    expect(() => teacherAudio.unlock()).not.toThrow();
    expect(() => teacherAudio.speakTwiceImmediate('安')).not.toThrow();
    expect(() => teacherAudio.stop()).not.toThrow();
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
