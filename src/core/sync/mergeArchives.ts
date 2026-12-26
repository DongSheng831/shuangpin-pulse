import type { KeyStat } from '../../components/LeadKeyboard';
import type { MotorDimKey, PhoneticDimKey } from '../diagnosis/diagnoser';
import {
  createEmptyMotorStats,
  createEmptyPhoneticStats,
  normalizeArchive,
  rebuildDailyHistoryFromSessions
} from '../memory/db';
import type {
  AiMemo,
  CharMemoryEntry,
  DiagBucket,
  SessionLogEntry,
  UserArchive
} from '../memory/types';
import type { CustomShuangpinScheme } from '../schemes/customSchemes';
import { isBuiltInSchemeId, isCustomSchemeId, SCHEME_ORDER } from '../schemes/meta';

function mergeBucket(a?: DiagBucket, b?: DiagBucket): DiagBucket {
  const count = Math.max(a?.count || 0, b?.count || 0);
  const examples: string[] = [];
  const seen = new Set<string>();
  for (const ex of [...(a?.examples || []), ...(b?.examples || [])]) {
    if (ex && !seen.has(ex)) {
      seen.add(ex);
      examples.push(ex);
      if (examples.length >= 8) break;
    }
  }
  const lastErrorAt = Math.max(a?.lastErrorAt || 0, b?.lastErrorAt || 0);
  const recentCorrectStreak =
    (a?.lastErrorAt || 0) >= (b?.lastErrorAt || 0)
      ? Math.max(a?.recentCorrectStreak || 0, b?.recentCorrectStreak || 0)
      : Math.max(b?.recentCorrectStreak || 0, 0);
  return {
    count,
    examples,
    ...(lastErrorAt > 0 ? { lastErrorAt } : {}),
    ...(recentCorrectStreak > 0 ? { recentCorrectStreak } : {})
  };
}

function mergeKeyStatsMap(
  a: Record<string, KeyStat> = {},
  b: Record<string, KeyStat> = {}
): Record<string, KeyStat> {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const merged: Record<string, KeyStat> = {};
  for (const k of keys) {
    const ka = a[k];
    const kb = b[k];
    if (ka && kb) {
      const ok = Math.max(ka.ok, kb.ok);
      const err = Math.max(ka.err, kb.err);
      merged[k] = {
        ok,
        err,
        totalMs: Math.max(ka.totalMs, kb.totalMs),
        count: ok + err
      };
    } else {
      merged[k] = { ...(ka || kb) };
    }
  }
  return merged;
}

function mergeCharMemory(
  a: Record<string, CharMemoryEntry>,
  b: Record<string, CharMemoryEntry>
): Record<string, CharMemoryEntry> {
  const chars = new Set([...Object.keys(a), ...Object.keys(b)]);
  const merged: Record<string, CharMemoryEntry> = {};

  for (const ch of chars) {
    const ca = a[ch];
    const cb = b[ch];
    if (!ca || !cb) {
      merged[ch] = { ...(ca || cb) };
      continue;
    }

    const newer =
      ca.lastPracticedAt !== cb.lastPracticedAt
        ? ca.lastPracticedAt > cb.lastPracticedAt
          ? ca
          : cb
        : ca.srsStage >= cb.srsStage
          ? ca
          : cb;

    merged[ch] = {
      ...newer,
      err: Math.max(ca.err, cb.err),
      streakOk:
        ca.lastPracticedAt === cb.lastPracticedAt
          ? Math.max(ca.streakOk, cb.streakOk)
          : newer.streakOk,
      srsStage:
        ca.lastPracticedAt === cb.lastPracticedAt
          ? Math.max(ca.srsStage, cb.srsStage)
          : newer.srsStage
    };
  }
  return merged;
}

function mergeCustomSchemes(
  localSchemes: CustomShuangpinScheme[] = [],
  localDeleted: Record<string, number> = {},
  remoteSchemes: CustomShuangpinScheme[] = [],
  remoteDeleted: Record<string, number> = {}
): {
  customSchemes: CustomShuangpinScheme[];
  deletedCustomSchemeIds: Record<string, number>;
} {
  const deletedMap: Record<string, number> = {};
  for (const [id, ts] of [
    ...Object.entries(localDeleted),
    ...Object.entries(remoteDeleted)
  ]) {
    if (typeof ts === 'number' && Number.isFinite(ts) && ts > 0) {
      deletedMap[id] = Math.max(deletedMap[id] || 0, ts);
    }
  }

  const byId = new Map<string, CustomShuangpinScheme>();
  for (const item of [...localSchemes, ...remoteSchemes]) {
    if (!item || typeof item !== 'object' || !item.id) continue;
    const prev = byId.get(item.id);
    if (!prev) {
      byId.set(item.id, item);
      continue;
    }
    const prevTs = prev.updatedAt || 0;
    const nextTs = item.updatedAt || 0;
    if (nextTs >= prevTs) {
      byId.set(item.id, item);
    }
  }

  const customSchemes: CustomShuangpinScheme[] = [];
  for (const [id, scheme] of byId.entries()) {
    const deletedAt = deletedMap[id] || 0;
    const schemeTs = scheme.updatedAt || 0;
    if (deletedAt > 0 && deletedAt >= schemeTs) {
      continue;
    }
    if (deletedAt > 0 && schemeTs > deletedAt) {
      delete deletedMap[id];
    }
    customSchemes.push(scheme);
  }

  return {
    customSchemes,
    deletedCustomSchemeIds: deletedMap
  };
}

/**
 * Strictly idempotent archive merge for Guest-to-Cloud & multi-device sync.
 * Uses sessionId deduplication + Math.max to guarantee repeated syncs never double-count.
 */
export function mergeArchives(
  rawLocal: UserArchive,
  rawRemote: UserArchive
): UserArchive {
  const local = normalizeArchive(rawLocal);
  const remote = normalizeArchive(rawRemote);

  // 1. Deduplicate sessionLogs by sessionId
  const sessionMap = new Map<string, SessionLogEntry>();
  for (const s of [...local.sessionLogs, ...remote.sessionLogs]) {
    if (s.sessionId && !sessionMap.has(s.sessionId)) {
      sessionMap.set(s.sessionId, s);
    }
  }
  const sessionLogs = Array.from(sessionMap.values())
    .sort((x, y) => y.finishedAt - x.finishedAt)
    .slice(0, 500);

  // 2. Rebuild dailyHistory deterministically from deduplicated sessions + Math.max
  const preMaxDaily = rebuildDailyHistoryFromSessions(
    [],
    { ...local.dailyHistory }
  );
  for (const [date, rec] of Object.entries(remote.dailyHistory)) {
    const cur = preMaxDaily[date];
    if (cur) {
      preMaxDaily[date] = {
        sessions: Math.max(cur.sessions, rec.sessions),
        chars: Math.max(cur.chars, rec.chars),
        correct: Math.max(cur.correct, rec.correct),
        wrong: Math.max(cur.wrong, rec.wrong),
        wpmSum: Math.max(cur.wpmSum, rec.wpmSum)
      };
    } else {
      preMaxDaily[date] = { ...rec };
    }
  }
  const dailyHistory = rebuildDailyHistoryFromSessions(sessionLogs, preMaxDaily);

  // 3. Shared phonetic diagnostics
  const phoneticDiagStats = createEmptyPhoneticStats();
  for (const dim of Object.keys(phoneticDiagStats) as PhoneticDimKey[]) {
    phoneticDiagStats[dim] = mergeBucket(
      local.phoneticDiagStats[dim],
      remote.phoneticDiagStats[dim]
    );
  }

  // 4. Per-scheme motor diagnostics & keyStats (preserving built-in + custom_* schemes)
  const motorDiagStatsByScheme: Record<string, Record<MotorDimKey, DiagBucket>> = {};
  const keyStatsByScheme: Record<string, Record<string, KeyStat>> = {};

  const allSchemeIds = new Set<string>([
    ...SCHEME_ORDER,
    ...Object.keys(local.motorDiagStatsByScheme),
    ...Object.keys(remote.motorDiagStatsByScheme),
    ...Object.keys(local.keyStatsByScheme),
    ...Object.keys(remote.keyStatsByScheme)
  ]);

  for (const id of allSchemeIds) {
    if (!isBuiltInSchemeId(id) && !isCustomSchemeId(id)) continue;
    const motor = createEmptyMotorStats();
    for (const dim of Object.keys(motor) as MotorDimKey[]) {
      motor[dim] = mergeBucket(
        local.motorDiagStatsByScheme[id]?.[dim],
        remote.motorDiagStatsByScheme[id]?.[dim]
      );
    }
    motorDiagStatsByScheme[id] = motor;
    keyStatsByScheme[id] = mergeKeyStatsMap(
      local.keyStatsByScheme[id],
      remote.keyStatsByScheme[id]
    );
  }

  // 5. Char memory + SRS
  const charMemory = mergeCharMemory(local.charMemory, remote.charMemory);

  // 6. AI memos & custom mistakes deduplication
  const memoMap = new Map<string, AiMemo>();
  for (const m of [...local.aiMemos, ...remote.aiMemos]) {
    const k = `${m.date}::${m.text}`;
    if (m.text && !memoMap.has(k)) memoMap.set(k, m);
  }
  const aiMemos = Array.from(memoMap.values()).slice(0, 30);

  const customMistakes: string[] = [];
  const mistakeSeen = new Set<string>();
  for (const w of [...local.customMistakes, ...remote.customMistakes]) {
    if (w && !mistakeSeen.has(w)) {
      mistakeSeen.add(w);
      customMistakes.push(w);
    }
  }

  const mergedCustom = mergeCustomSchemes(
    local.customSchemes,
    local.deletedCustomSchemeIds,
    remote.customSchemes,
    remote.deletedCustomSchemeIds
  );

  return {
    schemaVersion: 2,
    updatedAt: Math.max(local.updatedAt, remote.updatedAt),
    phoneticDiagStats,
    motorDiagStatsByScheme,
    keyStatsByScheme,
    charMemory,
    sessionLogs,
    dailyHistory,
    aiMemos,
    customMistakes,
    customSchemes: mergedCustom.customSchemes,
    deletedCustomSchemeIds: mergedCustom.deletedCustomSchemeIds
  };
}
