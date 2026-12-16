import { describe, expect, it } from 'vitest';
import {
  buildClinicalPassage,
  computeIkiTelemetry,
  formatIssueLabel,
  fromDbScheme,
  getCurrentShanghaiWeekKey,
  toDbScheme,
  validateCallsign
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
});
