import { describe, expect, it } from 'vitest';
import {
  buildStuckCharsList,
  formatDurationSec
} from '../src/components/SessionReportModal';
import { buildClinicalPassage } from '../src/core/corpus/clinicalPassage';
import { buildLocal14DayTrend, getTodayStr } from '../src/core/memory/db';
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

  it('embeds theme toggle in all SEO pages and 9-dim mapping footnote in /tips/', () => {
    const pages = buildAllSeoPages();
    for (const page of pages) {
      expect(page.html).toContain('id="seo-theme-toggle"');
    }
    const tips = pages.find((p) => p.route === '/tips');
    expect(tips?.html).toContain('专项训练 → 平翘舌');
    expect(tips?.html).toContain('9 个独立诊断维度归并为 5 类展示');
  });
});
