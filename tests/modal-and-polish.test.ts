import { describe, expect, it } from 'vitest';
import {
  buildStuckCharsList,
  formatDurationSec
} from '../src/components/SessionReportModal';
import { buildClinicalPassage } from '../src/core/corpus/clinicalPassage';
import {
  buildArchiveReportSnapshot,
  buildRoundReportSnapshot,
  formatElapsedDuration
} from '../src/core/export/roundReportSnapshot';
import {
  buildLocal14DayTrend,
  createDefaultArchive,
  formatLocalDateTime,
  getTodayStr
} from '../src/core/memory/db';
import { parseTextToTokens } from '../src/core/pinyin/encoder';
import { getScheme } from '../src/core/schemes/registry';
import { buildAllSeoPages } from '../src/seo/staticPages';

describe('Session Report, Local 14-Day Trend, Clinical Passage & SEO Polish', () => {
  it('formats durations in seconds with 1 decimal and deduplicates wrong + slow stuck chars', () => {
    expect(formatDurationSec(5503)).toBe('5.5s');
    expect(formatDurationSec(2176)).toBe('2.2s');
    expect(formatDurationSec(840)).toBe('0.8s');

    const stuck = buildStuckCharsList(
      ['傍', '阵', '灯'],
      [
        { char: '傍', code: 'bh', ms: 5503, startLatency: 3000, intraLatency: 2503 },
        { char: '阵', code: 'vf', ms: 2176, startLatency: 1400, intraLatency: 776 },
        { char: '灯', code: 'dg', ms: 420, startLatency: 220, intraLatency: 200 },
        { char: '伞', code: 'sj', ms: 1850, startLatency: 1100, intraLatency: 750 },
        { char: '快', code: 'kk', ms: 310, startLatency: 180, intraLatency: 130 }
      ]
    );

    expect(stuck.map((s) => `${s.char}:${s.kind}`)).toEqual([
      '傍:wrong',
      '阵:wrong',
      '灯:wrong',
      '伞:slow'
    ]);
    expect(stuck[0].ms).toBe(5503);
    expect(stuck[3].ms).toBe(1850);
  });

  it('builds 14-day trend strictly in local calendar time without UTC drift', () => {
    const anchor = new Date(2026, 11, 26, 0, 5, 0);
    const todayKey = getTodayStr(anchor);
    expect(todayKey).toBe('2026-12-26');

    const { bars, activeDays } = buildLocal14DayTrend(
      {
        [todayKey]: {
          sessions: 1,
          chars: 68,
          correct: 64,
          wrong: 4,
          wpmSum: 55
        }
      },
      anchor
    );

    expect(bars).toHaveLength(14);
    expect(activeDays).toBe(1);
    expect(bars[13].key).toBe('2026-12-26');
    expect(bars[13].label).toBe('12/26');
    expect(bars[13].isToday).toBe(true);
    expect(bars[13].acc).toBe(94);
  });

  it('synchronously generates 60s clinical passage without network or async chunks', () => {
    const passage = buildClinicalPassage();
    expect(passage.topicLabel).toBe('60s 压测');
    expect(passage.text.length).toBeGreaterThan(200);
  });

  it('embeds theme toggle in all SEO pages, Neo-Editorial 1160px tokens, and 9-dim mapping footnote in /tips/', () => {
    const pages = buildAllSeoPages();
    for (const page of pages) {
      expect(page.html).toContain('id="seo-theme-toggle"');
      expect(page.html).toContain('max-width: 1160px');
      expect(page.html).toContain('--bg-oled: #121210');
      expect(page.html).not.toContain('--bg-oled: #000000');
    }
    const tips = pages.find((p) => p.route === '/tips');
    expect(tips?.html).toContain('专项训练 → 平翘舌');
    expect(tips?.html).toContain('9 个独立诊断维度归并为 5 类展示');
  });

  it('builds a single-source-of-truth RoundReportSnapshot with local time and consistent 9-dim counts', () => {
    const zrm = getScheme('zrm');
    const tokens = parseTextToTokens('傍晚阵雨灯伞质', zrm);
    const ts = new Date(2026, 11, 26, 17, 45, 0).getTime();
    const dt = formatLocalDateTime(ts);
    expect(dt.fullLabel).toBe('2026.12.26 17:45');
    expect(formatElapsedDuration(48_230)).toBe('48.2s');

    const snapshot = buildRoundReportSnapshot({
      scheme: zrm,
      modeLabel: '综合摸底',
      articleTitle: '城市夜色',
      wpm: 62,
      acc: 91,
      wrongCount: 5,
      wrongChars: ['傍', '阵', '灯', '伞', '质'],
      charTimings: [
        { char: '傍', code: 'bh', ms: 5503, startLatency: 3200, intraLatency: 2303 },
        { char: '晚', code: 'wj', ms: 420, startLatency: 220, intraLatency: 200 },
        { char: '阵', code: 'vf', ms: 2176, startLatency: 1400, intraLatency: 776 },
        { char: '雨', code: 'yu', ms: 380, startLatency: 200, intraLatency: 180 },
        { char: '灯', code: 'dg', ms: 1410, startLatency: 900, intraLatency: 510 },
        { char: '伞', code: 'sj', ms: 1850, startLatency: 1100, intraLatency: 750 },
        { char: '质', code: 'vi', ms: 1250, startLatency: 800, intraLatency: 450 }
      ],
      elapsedMs: 48_230,
      tokens,
      errorSamples: [
        { char: '傍', expectedCode: 'bh', typedCode: 'bj', pinyin: 'bang', rootCause: 'nasal', rootCauseName: '前后鼻音混淆' },
        { char: '阵', expectedCode: 'vf', typedCode: 'zf', pinyin: 'zhen', rootCause: 'retroflex', rootCauseName: '平翘舌混淆' },
        { char: '灯', expectedCode: 'dg', typedCode: 'df', pinyin: 'deng', rootCause: 'nasal', rootCauseName: '前后鼻音混淆' },
        { char: '伞', expectedCode: 'sj', typedCode: 'uj', pinyin: 'san', rootCause: 'retroflex', rootCauseName: '平翘舌混淆' },
        { char: '质', expectedCode: 'vi', typedCode: 'zi', pinyin: 'zhi', rootCause: 'retroflex', rootCauseName: '平翘舌混淆' }
      ],
      now: ts
    });

    expect(snapshot.scope).toBe('round');
    expect(snapshot.localDateTimeLabel).toBe('2026.12.26 17:45');
    expect(snapshot.totalChars).toBe(7);
    expect(snapshot.wrongCount).toBe(5);
    expect(snapshot.stuckChars).toHaveLength(5);
    expect(snapshot.stuckChars[0]).toMatchObject({
      char: '傍',
      code: 'BH',
      isWrong: true,
      durationLabel: '5.5s'
    });
    expect(snapshot.diagnosisSummary.abnormalCount + snapshot.diagnosisSummary.healthyCount).toBe(9);
    expect(snapshot.diagnosisSummary.topAbnormal[0].key).toBe('retroflex');

    const archiveSnap = buildArchiveReportSnapshot(createDefaultArchive(), zrm, ts);
    expect(archiveSnap.scope).toBe('archive');
    expect(archiveSnap.diagnosisSummary.healthyCount).toBe(9);
  });
});
