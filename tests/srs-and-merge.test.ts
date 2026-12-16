import { describe, expect, it } from 'vitest';
import {
  createDefaultArchive,
  parseImportedArchiveJson
} from '../src/core/memory/db';
import {
  DAY_MS,
  getDueReviewChars,
  isCharMastered,
  updateCharMemoryOnResult
} from '../src/core/memory/srs';
import { mergeArchives } from '../src/core/sync/mergeArchives';

describe('SRS Scheduler & Idempotent Archive Merge', () => {
  it('advances SRS stages 1->3->7->14 days and resets on mistake', () => {
    const t0 = 1_700_000_000_000;
    let entry = updateCharMemoryOnResult(undefined, {
      isOk: false,
      tonePy: 'qīng',
      code: 'qy',
      now: t0
    });
    expect(entry.err).toBe(1);
    expect(entry.srsStage).toBe(0);
    expect(entry.nextReviewAt).toBe(t0 + DAY_MS);

    // Stage 1: +1 day
    entry = updateCharMemoryOnResult(entry, {
      isOk: true,
      tonePy: 'qīng',
      code: 'qy',
      now: t0 + 1000
    });
    expect(entry.srsStage).toBe(1);
    expect(entry.nextReviewAt).toBe(t0 + 1000 + DAY_MS);

    // Stage 2: after 1 day -> +3 days
    const t2 = entry.nextReviewAt + 10;
    entry = updateCharMemoryOnResult(entry, {
      isOk: true,
      tonePy: 'qīng',
      code: 'qy',
      now: t2
    });
    expect(entry.srsStage).toBe(2);
    expect(entry.nextReviewAt).toBe(t2 + 3 * DAY_MS);

    // Stage 3: after 3 days -> +7 days, streakOk=3 -> mastered
    const t3 = entry.nextReviewAt + 10;
    entry = updateCharMemoryOnResult(entry, {
      isOk: true,
      tonePy: 'qīng',
      code: 'qy',
      now: t3
    });
    expect(entry.srsStage).toBe(3);
    expect(isCharMastered(entry)).toBe(true);

    // Mistake resets streak & stage
    entry = updateCharMemoryOnResult(entry, {
      isOk: false,
      tonePy: 'qīng',
      code: 'qy',
      now: t3 + 500
    });
    expect(entry.srsStage).toBe(0);
    expect(entry.streakOk).toBe(0);
    expect(isCharMastered(entry)).toBe(false);

    const due = getDueReviewChars({ 清: entry }, t3 + 500 + DAY_MS + 1);
    expect(due[0]?.char).toBe('清');
    expect(due[0]?.isDue).toBe(true);
  });

  it('merges archives idempotently without double-counting repeated syncs', () => {
    const local = createDefaultArchive();
    local.sessionLogs = [
      {
        sessionId: 'sess-1',
        date: '2026-12-16',
        schemeId: 'zrm',
        chars: 50,
        correct: 48,
        wrong: 2,
        wpm: 60,
        finishedAt: 1000
      }
    ];
    local.dailyHistory['2026-12-16'] = {
      sessions: 1,
      chars: 50,
      correct: 48,
      wrong: 2,
      wpmSum: 60
    };
    local.keyStatsByScheme.zrm = {
      q: { ok: 10, err: 1, totalMs: 3000, count: 11 }
    };

    const remote = createDefaultArchive();
    remote.sessionLogs = [
      // Same sessionId as local + a new session from another device
      local.sessionLogs[0],
      {
        sessionId: 'sess-2',
        date: '2026-12-16',
        schemeId: 'xiaohe',
        chars: 40,
        correct: 39,
        wrong: 1,
        wpm: 55,
        finishedAt: 2000
      }
    ];
    remote.keyStatsByScheme.zrm = {
      q: { ok: 10, err: 1, totalMs: 3000, count: 11 }
    };

    const mergedOnce = mergeArchives(local, remote);
    expect(mergedOnce.sessionLogs).toHaveLength(2);
    expect(mergedOnce.dailyHistory['2026-12-16'].sessions).toBe(2);
    expect(mergedOnce.dailyHistory['2026-12-16'].chars).toBe(90);
    expect(mergedOnce.keyStatsByScheme.zrm.q.ok).toBe(10);

    // Repeating merge with itself must produce exact same counts (strictly idempotent)
    const mergedTwice = mergeArchives(mergedOnce, mergedOnce);
    expect(mergedTwice.sessionLogs).toHaveLength(2);
    expect(mergedTwice.dailyHistory['2026-12-16'].sessions).toBe(2);
    expect(mergedTwice.dailyHistory['2026-12-16'].chars).toBe(90);
    expect(mergedTwice.keyStatsByScheme.zrm.q.ok).toBe(10);
  });

  it('migrates legacy prototype zrm_pulse.html JSON backup cleanly', () => {
    const legacyJson = JSON.stringify({
      keyStats: { v: { ok: 5, err: 2, totalMs: 1200, count: 7 } },
      diagStats: {
        nasal: { count: 3, examples: ['进(jìn JN≠JY)'] },
        zrm_map: { count: 4, examples: ['月(yuè YT≠YX)'] }
      },
      charMemory: {
        进: { err: 2, streakOk: 1, lastPy: 'jìn', lastCode: 'jn' }
      },
      customMistakes: ['清静']
    });

    const migrated = parseImportedArchiveJson(legacyJson);
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.keyStatsByScheme.zrm.v.ok).toBe(5);
    expect(migrated.phoneticDiagStats.nasal.count).toBe(3);
    expect(migrated.motorDiagStatsByScheme.zrm.scheme_map.count).toBe(4);
    expect(migrated.charMemory['进'].err).toBe(2);
    expect(migrated.customMistakes).toContain('清静');
  });
});
