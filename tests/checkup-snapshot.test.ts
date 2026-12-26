import { describe, expect, it } from 'vitest';
import {
  buildCheckupSnapshot,
  getSpeedBadge,
  HEALTHY_FALLBACK_ISSUE,
  HEALTHY_FALLBACK_PRESCRIPTION
} from '../src/core/export/checkupSnapshot';
import {
  buildArchiveReportSnapshot,
  buildRoundReportSnapshot
} from '../src/core/export/roundReportSnapshot';
import { createDefaultArchive } from '../src/core/memory/db';
import { parseTextToTokens } from '../src/core/pinyin/encoder';
import { getScheme } from '../src/core/schemes/registry';
import type { ShuangpinScheme } from '../src/core/schemes/types';

describe('CheckupSnapshot Single Source of Truth', () => {
  it('maps WPM intervals to exact speedBadge labels', () => {
    expect(getSpeedBadge(-10)).toBe('稳步起飞 · 夯实肌肉记忆');
    expect(getSpeedBadge(0)).toBe('稳步起飞 · 夯实肌肉记忆');
    expect(getSpeedBadge(59)).toBe('稳步起飞 · 夯实肌肉记忆');
    expect(getSpeedBadge(60)).toBe('渐入佳境 · 节奏在线');
    expect(getSpeedBadge(119)).toBe('渐入佳境 · 节奏在线');
    expect(getSpeedBadge(120)).toBe('疾风骤雨 · 键盘生风');
    expect(getSpeedBadge(199)).toBe('疾风骤雨 · 键盘生风');
    expect(getSpeedBadge(200)).toBe('手速超神 · 键盘冒烟');
    expect(getSpeedBadge(260)).toBe('手速超神 · 键盘冒烟');
  });

  it('builds round CheckupSnapshot with top 3 issues sorted by count and exact prescription', () => {
    const zrm = getScheme('zrm');
    const ts = new Date(2026, 11, 26, 20, 15, 0).getTime();

    const snap = buildCheckupSnapshot({
      scope: 'round',
      scheme: zrm,
      articleTitle: '城市夜色',
      wpm: 124.6,
      accuracy: 93.4,
      errorCount: 6,
      errorSamples: [
        { char: '快', expectedCode: 'kk', typedCode: 'ky', pinyin: 'kuai', rootCause: 'scheme_map', rootCauseName: '自然码韵母盲区' },
        { char: '选', expectedCode: 'xr', typedCode: 'xt', pinyin: 'xuan', rootCause: 'scheme_map', rootCauseName: '自然码韵母盲区' },
        { char: '略', expectedCode: 'lt', typedCode: 'lx', pinyin: 'lue', rootCause: 'scheme_map', rootCauseName: '自然码韵母盲区' },
        { char: '傍', expectedCode: 'bh', typedCode: 'bj', pinyin: 'bang', rootCause: 'nasal', rootCauseName: '前后鼻音混淆' },
        { char: '灯', expectedCode: 'dg', typedCode: 'df', pinyin: 'deng', rootCause: 'nasal', rootCauseName: '前后鼻音混淆' },
        { char: '阵', expectedCode: 'vf', typedCode: 'zf', pinyin: 'zhen', rootCause: 'retroflex', rootCauseName: '平翘舌混淆' },
        { char: '的', expectedCode: 'de', typedCode: 'dr', pinyin: 'de', rootCause: 'adjacent', rootCauseName: '相邻键物理误触' }
      ],
      now: ts
    });

    expect(snap).toEqual({
      scope: 'round',
      schemeId: 'zrm',
      schemeName: '自然码',
      dateStr: '2026.12.26',
      scopeLabel: '城市夜色',
      wpm: 125,
      accuracy: 93,
      errorCount: 6,
      rounds: 1,
      topIssues: [
        { key: 'scheme_map', label: '自然码韵母盲区' },
        { key: 'nasal', label: '前后鼻音混淆' },
        { key: 'retroflex', label: '平翘舌混淆' }
      ],
      hasIssues: true,
      primaryPrescription: '针对「自然码韵母盲区」开展靶向特训！',
      speedBadge: '疾风骤雨 · 键盘生风'
    });
  });

  it('returns healthy fallback issue and prescription when errorSamples is empty', () => {
    const xiaohe = getScheme('xiaohe');
    const ts = new Date(2026, 11, 26, 9, 0, 0).getTime();

    const snap = buildCheckupSnapshot({
      scope: 'round',
      scheme: xiaohe,
      articleTitle: '晨间热身',
      wpm: 88,
      accuracy: 100,
      errorCount: 0,
      errorSamples: [],
      now: ts
    });

    expect(snap.hasIssues).toBe(false);
    expect(snap.topIssues).toEqual([HEALTHY_FALLBACK_ISSUE]);
    expect(snap.primaryPrescription).toBe(HEALTHY_FALLBACK_PRESCRIPTION);
    expect(snap.speedBadge).toBe('渐入佳境 · 节奏在线');
    expect(snap.schemeName).toBe('小鹤双拼');
  });

  it('aggregates archive CheckupSnapshot across training days and syncs scheme switching', () => {
    const zrm = getScheme('zrm');
    const xiaohe = getScheme('xiaohe');
    const customBase = getScheme('zrm');
    const customScheme: ShuangpinScheme = {
      ...customBase,
      id: 'custom_test' as ShuangpinScheme['id'],
      name: '星空双拼',
      shortName: '星空'
    };

    const archive = createDefaultArchive();
    archive.dailyHistory['2026-12-25'] = {
      sessions: 2,
      chars: 120,
      correct: 110,
      wrong: 10,
      wpmSum: 140
    };
    archive.dailyHistory['2026-12-26'] = {
      sessions: 1,
      chars: 80,
      correct: 76,
      wrong: 4,
      wpmSum: 85
    };
    archive.phoneticDiagStats.nasal.count = 3;
    archive.motorDiagStatsByScheme.zrm.scheme_map.count = 6;
    archive.motorDiagStatsByScheme.xiaohe.adjacent.count = 5;

    const ts = new Date(2026, 11, 26, 12, 0, 0).getTime();
    const zrmSnap = buildCheckupSnapshot({ scope: 'archive', archive, scheme: zrm, now: ts });
    expect(zrmSnap.scopeLabel).toBe('2个训练日汇总');
    expect(zrmSnap.rounds).toBe(3);
    expect(zrmSnap.wpm).toBe(75);
    expect(zrmSnap.accuracy).toBe(93);
    expect(zrmSnap.errorCount).toBe(14);
    expect(zrmSnap.topIssues).toEqual([
      { key: 'scheme_map', label: '自然码韵母盲区' },
      { key: 'nasal', label: '前后鼻音混淆' }
    ]);
    expect(zrmSnap.primaryPrescription).toBe('针对「自然码韵母盲区」开展靶向特训！');

    const xiaoheSnap = buildCheckupSnapshot({ scope: 'archive', archive, scheme: xiaohe, now: ts });
    expect(xiaoheSnap.schemeName).toBe('小鹤双拼');
    expect(xiaoheSnap.topIssues).toEqual([
      { key: 'adjacent', label: '相邻键物理误触' },
      { key: 'nasal', label: '前后鼻音混淆' }
    ]);
    expect(xiaoheSnap.primaryPrescription).toBe('针对「相邻键物理误触」开展靶向特训！');

    const customSnap = buildCheckupSnapshot({ scope: 'archive', archive, scheme: customScheme, now: ts });
    expect(customSnap.schemeName).toBe('星空双拼');
    expect(customSnap.topIssues).toEqual([
      { key: 'nasal', label: '前后鼻音混淆' }
    ]);
  });

  it('keeps RoundReportSnapshot and embedded checkup 100% identical for round and archive views', () => {
    const zrm = getScheme('zrm');
    const tokens = parseTextToTokens('清风明月', zrm);
    const ts = new Date(2026, 11, 26, 18, 30, 0).getTime();

    const roundReport = buildRoundReportSnapshot({
      scheme: zrm,
      modeLabel: '综合摸底',
      articleTitle: '清风短文',
      wpm: 95,
      acc: 96,
      wrongCount: 2,
      wrongChars: ['清', '风'],
      charTimings: [
        { char: '清', code: 'qy', ms: 1200, startLatency: 700, intraLatency: 500 },
        { char: '风', code: 'fg', ms: 900, startLatency: 500, intraLatency: 400 }
      ],
      elapsedMs: 12000,
      tokens,
      errorSamples: [
        { char: '清', expectedCode: 'qy', typedCode: 'qn', pinyin: 'qing', rootCause: 'nasal', rootCauseName: '前后鼻音混淆' },
        { char: '风', expectedCode: 'fg', typedCode: 'ff', pinyin: 'feng', rootCause: 'nasal', rootCauseName: '前后鼻音混淆' }
      ],
      now: ts
    });

    expect(roundReport.wpm).toBe(roundReport.checkup.wpm);
    expect(roundReport.acc).toBe(roundReport.checkup.accuracy);
    expect(roundReport.wrongCount).toBe(roundReport.checkup.errorCount);
    expect(roundReport.rounds).toBe(roundReport.checkup.rounds);
    expect(roundReport.diagnosisSummary.topAbnormal[0].key).toBe(
      roundReport.checkup.topIssues[0].key
    );

    const archive = createDefaultArchive();
    archive.dailyHistory['2026-12-26'] = {
      sessions: 1,
      chars: 50,
      correct: 48,
      wrong: 2,
      wpmSum: 64
    };
    archive.phoneticDiagStats.retroflex.count = 2;
    const archiveReport = buildArchiveReportSnapshot(archive, zrm, ts);
    expect(archiveReport.wpm).toBe(archiveReport.checkup.wpm);
    expect(archiveReport.acc).toBe(archiveReport.checkup.accuracy);
    expect(archiveReport.wrongCount).toBe(archiveReport.checkup.errorCount);
    expect(archiveReport.rounds).toBe(archiveReport.checkup.rounds);
    expect(archiveReport.articleTitle).toBe(archiveReport.checkup.scopeLabel);
    expect(archiveReport.prescription.rootCauseAnalysis).toContain(
      archiveReport.checkup.primaryPrescription
    );
  });
});
