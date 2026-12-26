import { openDB } from 'idb';
import type { KeyStat } from '../../components/LeadKeyboard';
import type { DiagDimensionKey, MotorDimKey, PhoneticDimKey } from '../diagnosis/diagnoser';
import {
  validateCustomSchemeJson,
  type CustomShuangpinScheme
} from '../schemes/customSchemes';
import { isBuiltInSchemeId, isCustomSchemeId, SCHEME_ORDER } from '../schemes/meta';
import type { SchemeId } from '../schemes/types';
import type {
  CharMemoryEntry,
  DailyRecord,
  DiagBucket,
  SessionLogEntry,
  UserArchive
} from './types';

const DB_NAME = 'shuangpin_pulse_db';
const DB_VERSION = 1;
const STORE_NAME = 'archives';
const PRIMARY_KEY = 'primary';

export function getTodayStr(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

export interface LocalDateTimeInfo {
  dateDash: string;
  dateDot: string;
  timeStr: string;
  fullLabel: string;
  compactNo: string;
}

/**
 * Formats a timestamp strictly in the user's local timezone (never UTC toISOString).
 */
export function formatLocalDateTime(ts = Date.now()): LocalDateTimeInfo {
  const d = new Date(ts);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return {
    dateDash: `${yyyy}-${mm}-${dd}`,
    dateDot: `${yyyy}.${mm}.${dd}`,
    timeStr: `${hh}:${min}`,
    fullLabel: `${yyyy}.${mm}.${dd} ${hh}:${min}`,
    compactNo: `${yyyy}${mm}${dd}-${hh}${min}`
  };
}

export interface TrendDayBar {
  key: string;
  label: string;
  acc: number | null;
  chars: number;
  isToday: boolean;
  title: string;
}

/**
 * Builds a 14-day accuracy trend strictly anchored to the user's local calendar midnight.
 */
export function buildLocal14DayTrend(
  dailyHistory: Record<string, DailyRecord>,
  anchorDate = new Date()
): { bars: TrendDayBar[]; activeDays: number } {
  const y = anchorDate.getFullYear();
  const m = anchorDate.getMonth();
  const d = anchorDate.getDate();
  const bars: TrendDayBar[] = [];
  let activeDays = 0;

  for (let i = 13; i >= 0; i--) {
    const dt = new Date(y, m, d - i, 0, 0, 0, 0);
    const key = getTodayStr(dt);
    const label = `${dt.getMonth() + 1}/${dt.getDate()}`;
    const rec = dailyHistory[key];
    if (rec && rec.correct + rec.wrong > 0) {
      const acc = Math.round((rec.correct / (rec.correct + rec.wrong)) * 100);
      activeDays += 1;
      bars.push({
        key,
        label,
        acc,
        chars: rec.chars,
        isToday: i === 0,
        title: `${key} · 准确率 ${acc}% · 练字 ${rec.chars}`
      });
    } else {
      bars.push({
        key,
        label,
        acc: null,
        chars: 0,
        isToday: i === 0,
        title: `${key} · 未训练`
      });
    }
  }

  return { bars, activeDays };
}

function emptyBucket(): DiagBucket {
  return { count: 0, examples: [], lastErrorAt: 0, recentCorrectStreak: 0 };
}

export function createEmptyMotorStats(): Record<MotorDimKey, DiagBucket> {
  return {
    adjacent: emptyBucket(),
    scheme_map: emptyBucket(),
    zero_initial: emptyBucket(),
    transpose: emptyBucket(),
    fullpy: emptyBucket(),
    cross_scheme: emptyBucket()
  };
}

export function createEmptyPhoneticStats(): Record<PhoneticDimKey, DiagBucket> {
  return {
    nasal: emptyBucket(),
    retroflex: emptyBucket(),
    nlfh: emptyBucket()
  };
}

export function createDefaultArchive(): UserArchive {
  const motorDiagStatsByScheme: Record<string, Record<MotorDimKey, DiagBucket>> = {};
  const keyStatsByScheme: Record<string, Record<string, KeyStat>> = {};

  for (const id of SCHEME_ORDER) {
    motorDiagStatsByScheme[id] = createEmptyMotorStats();
    keyStatsByScheme[id] = {};
  }

  return {
    schemaVersion: 2,
    updatedAt: Date.now(),
    phoneticDiagStats: createEmptyPhoneticStats(),
    motorDiagStatsByScheme,
    keyStatsByScheme,
    charMemory: {},
    sessionLogs: [],
    dailyHistory: {},
    aiMemos: [],
    customMistakes: ['清静', '认真', '情况', '仿佛'],
    customSchemes: [],
    deletedCustomSchemeIds: {}
  };
}

function normalizeCustomSchemesList(raw: unknown): CustomShuangpinScheme[] {
  if (!Array.isArray(raw)) return [];
  const valid: CustomShuangpinScheme[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const check = validateCustomSchemeJson(JSON.stringify(item), []);
    if (check.valid && check.scheme && !seen.has(check.scheme.id)) {
      seen.add(check.scheme.id);
      valid.push(check.scheme);
    }
  }
  return valid;
}

function normalizeDeletedCustomIds(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (isCustomSchemeId(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) {
      result[k] = v;
    }
  }
  return result;
}

export function normalizeArchive(raw: Partial<UserArchive> | null | undefined): UserArchive {
  const def = createDefaultArchive();
  if (!raw || typeof raw !== 'object') return def;

  const motorDiagStatsByScheme = { ...def.motorDiagStatsByScheme };
  const keyStatsByScheme = { ...def.keyStatsByScheme };

  const allSchemeIds = new Set<string>([
    ...SCHEME_ORDER,
    ...Object.keys(raw.motorDiagStatsByScheme || {}),
    ...Object.keys(raw.keyStatsByScheme || {})
  ]);

  for (const id of allSchemeIds) {
    if (!isBuiltInSchemeId(id) && !isCustomSchemeId(id)) continue;
    motorDiagStatsByScheme[id] = {
      ...createEmptyMotorStats(),
      ...(raw.motorDiagStatsByScheme?.[id] || {})
    };
    keyStatsByScheme[id] = {
      ...(raw.keyStatsByScheme?.[id] || {})
    };
  }

  return {
    schemaVersion: 2,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
    phoneticDiagStats: {
      ...createEmptyPhoneticStats(),
      ...(raw.phoneticDiagStats || {})
    },
    motorDiagStatsByScheme,
    keyStatsByScheme,
    charMemory: { ...(raw.charMemory || {}) },
    sessionLogs: Array.isArray(raw.sessionLogs) ? [...raw.sessionLogs] : [],
    dailyHistory: { ...(raw.dailyHistory || {}) },
    aiMemos: Array.isArray(raw.aiMemos) ? [...raw.aiMemos] : [],
    customMistakes: Array.isArray(raw.customMistakes)
      ? [...raw.customMistakes]
      : [...def.customMistakes],
    customSchemes: normalizeCustomSchemesList(raw.customSchemes),
    deletedCustomSchemeIds: normalizeDeletedCustomIds(raw.deletedCustomSchemeIds)
  };
}

export function getCombinedDiagStats(
  archive: UserArchive,
  schemeId: SchemeId
): Record<DiagDimensionKey, DiagBucket> {
  const motor = archive.motorDiagStatsByScheme[schemeId] || createEmptyMotorStats();
  return {
    nasal: archive.phoneticDiagStats.nasal || emptyBucket(),
    retroflex: archive.phoneticDiagStats.retroflex || emptyBucket(),
    nlfh: archive.phoneticDiagStats.nlfh || emptyBucket(),
    adjacent: motor.adjacent || emptyBucket(),
    scheme_map: motor.scheme_map || emptyBucket(),
    zero_initial: motor.zero_initial || emptyBucket(),
    transpose: motor.transpose || emptyBucket(),
    fullpy: motor.fullpy || emptyBucket(),
    cross_scheme: motor.cross_scheme || emptyBucket()
  };
}

export function rebuildDailyHistoryFromSessions(
  sessionLogs: SessionLogEntry[],
  existingDailyHistory: Record<string, DailyRecord> = {}
): Record<string, DailyRecord> {
  const fromLogs: Record<string, DailyRecord> = {};
  for (const s of sessionLogs) {
    const cur = fromLogs[s.date] || {
      sessions: 0,
      chars: 0,
      correct: 0,
      wrong: 0,
      wpmSum: 0
    };
    cur.sessions += 1;
    cur.chars += s.chars;
    cur.correct += s.correct;
    cur.wrong += s.wrong;
    cur.wpmSum += s.wpm;
    fromLogs[s.date] = cur;
  }

  const allDates = new Set([
    ...Object.keys(existingDailyHistory),
    ...Object.keys(fromLogs)
  ]);

  const merged: Record<string, DailyRecord> = {};
  for (const date of allDates) {
    const a = fromLogs[date];
    const b = existingDailyHistory[date];
    if (a && b) {
      merged[date] = {
        sessions: Math.max(a.sessions, b.sessions),
        chars: Math.max(a.chars, b.chars),
        correct: Math.max(a.correct, b.correct),
        wrong: Math.max(a.wrong, b.wrong),
        wpmSum: Math.max(a.wpmSum, b.wpmSum)
      };
    } else {
      merged[date] = { ...(a || b) };
    }
  }
  return merged;
}

/** Supports both v2 archives and legacy prototype zrm_pulse.html JSON backups. */
export function parseImportedArchiveJson(jsonStr: string): UserArchive {
  const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('无效的 JSON 备份格式');
  }

  if (parsed.schemaVersion === 2) {
    return normalizeArchive(parsed as Partial<UserArchive>);
  }

  // Legacy prototype migration (zrm_pulse_mentor_v3_clean)
  const archive = createDefaultArchive();
  if (parsed.keyStats && typeof parsed.keyStats === 'object') {
    archive.keyStatsByScheme.zrm = parsed.keyStats as Record<string, KeyStat>;
  }

  const legacyDiag = parsed.diagStats as Record<string, DiagBucket> | undefined;
  if (legacyDiag && typeof legacyDiag === 'object') {
    if (legacyDiag.nasal) archive.phoneticDiagStats.nasal = legacyDiag.nasal;
    if (legacyDiag.retroflex) archive.phoneticDiagStats.retroflex = legacyDiag.retroflex;
    if (legacyDiag.nlfh) archive.phoneticDiagStats.nlfh = legacyDiag.nlfh;
    if (legacyDiag.adjacent) archive.motorDiagStatsByScheme.zrm.adjacent = legacyDiag.adjacent;
    if (legacyDiag.zrm_map) archive.motorDiagStatsByScheme.zrm.scheme_map = legacyDiag.zrm_map;
    if (legacyDiag.transpose) archive.motorDiagStatsByScheme.zrm.transpose = legacyDiag.transpose;
    if (legacyDiag.fullpy) archive.motorDiagStatsByScheme.zrm.fullpy = legacyDiag.fullpy;
  }

  const legacyCharMem = parsed.charMemory as
    | Record<string, { err?: number; streakOk?: number; lastPy?: string; lastCode?: string }>
    | undefined;
  if (legacyCharMem && typeof legacyCharMem === 'object') {
    const now = Date.now();
    const migrated: Record<string, CharMemoryEntry> = {};
    for (const [ch, m] of Object.entries(legacyCharMem)) {
      const streak = m.streakOk || 0;
      const err = m.err || 0;
      migrated[ch] = {
        err,
        streakOk: streak,
        lastPy: m.lastPy || '',
        lastCode: m.lastCode || '',
        srsStage: err >= 1 && streak >= 3 ? 3 : 0,
        nextReviewAt: now,
        lastPracticedAt: now
      };
    }
    archive.charMemory = migrated;
  }

  if (parsed.dailyHistory && typeof parsed.dailyHistory === 'object') {
    archive.dailyHistory = parsed.dailyHistory as Record<string, DailyRecord>;
  }
  if (Array.isArray(parsed.aiMemos)) {
    archive.aiMemos = parsed.aiMemos as UserArchive['aiMemos'];
  }
  if (Array.isArray(parsed.customMistakes)) {
    archive.customMistakes = parsed.customMistakes as string[];
  }

  return archive;
}

async function getDb() {
  if (typeof indexedDB === 'undefined') return null;
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    }
  });
}

export async function loadArchive(): Promise<UserArchive> {
  try {
    const db = await getDb();
    if (!db) return createDefaultArchive();
    const record = (await db.get(STORE_NAME, PRIMARY_KEY)) as Partial<UserArchive> | undefined;
    return record ? normalizeArchive(record) : createDefaultArchive();
  } catch {
    return createDefaultArchive();
  }
}

export async function saveArchive(archive: UserArchive): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.put(STORE_NAME, archive, PRIMARY_KEY);
  } catch {
    // Ignore IndexedDB quota/private mode errors gracefully
  }
}
