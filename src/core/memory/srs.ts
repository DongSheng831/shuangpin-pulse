import type { CharMemoryEntry } from './types';

export const SRS_INTERVAL_DAYS = [1, 3, 7, 14] as const;
export const DAY_MS = 86_400_000;

export function updateCharMemoryOnResult(
  prev: CharMemoryEntry | undefined,
  params: {
    isOk: boolean;
    tonePy: string;
    code: string;
    now?: number;
  }
): CharMemoryEntry {
  const now = params.now ?? Date.now();
  const base: CharMemoryEntry = prev
    ? { ...prev }
    : {
        err: 0,
        streakOk: 0,
        lastPy: params.tonePy,
        lastCode: params.code,
        srsStage: 0,
        nextReviewAt: 0,
        lastPracticedAt: now
      };

  base.lastPy = params.tonePy || base.lastPy;
  base.lastCode = params.code || base.lastCode;
  base.lastPracticedAt = now;

  if (!params.isOk) {
    base.err += 1;
    base.streakOk = 0;
    base.srsStage = 0;
    base.nextReviewAt = now + DAY_MS;
    return base;
  }

  base.streakOk += 1;

  if (base.err >= 1) {
    if (base.srsStage === 0 || now >= base.nextReviewAt) {
      const nextStage = Math.min(base.srsStage + 1, SRS_INTERVAL_DAYS.length);
      base.srsStage = nextStage;
      const days = SRS_INTERVAL_DAYS[nextStage - 1];
      base.nextReviewAt = now + days * DAY_MS;
    }
  }

  return base;
}

export function isCharMastered(entry: CharMemoryEntry): boolean {
  return entry.err >= 1 && entry.srsStage >= 3 && entry.streakOk >= 3;
}

export function isCharDueForReview(
  entry: CharMemoryEntry,
  now = Date.now()
): boolean {
  return (
    entry.err >= 1 &&
    !isCharMastered(entry) &&
    (entry.nextReviewAt <= now || entry.streakOk < 3)
  );
}

export function getDueReviewChars(
  charMemory: Record<string, CharMemoryEntry>,
  now = Date.now(),
  limit = 16
): Array<{ char: string; entry: CharMemoryEntry; isDue: boolean }> {
  return Object.entries(charMemory)
    .filter(([, m]) => m.err >= 1 && !isCharMastered(m))
    .map(([char, entry]) => ({
      char,
      entry,
      isDue: entry.nextReviewAt <= now
    }))
    .sort((a, b) => {
      if (a.isDue !== b.isDue) return a.isDue ? -1 : 1;
      return b.entry.err - a.entry.err;
    })
    .slice(0, limit);
}

export function getMasteredChars(
  charMemory: Record<string, CharMemoryEntry>,
  limit = 16
): Array<{ char: string; entry: CharMemoryEntry }> {
  return Object.entries(charMemory)
    .filter(([, m]) => isCharMastered(m))
    .sort((a, b) => b[1].lastPracticedAt - a[1].lastPracticedAt)
    .slice(0, limit)
    .map(([char, entry]) => ({ char, entry }));
}
