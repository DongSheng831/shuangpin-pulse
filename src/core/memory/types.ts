import type { KeyStat } from '../../components/LeadKeyboard';
import type { MotorDimKey, PhoneticDimKey } from '../diagnosis/diagnoser';
import type { CustomShuangpinScheme } from '../schemes/customSchemes';
import type { SchemeId } from '../schemes/types';

export interface DiagBucket {
  count: number;
  examples: string[];
  lastErrorAt?: number;
  recentCorrectStreak?: number;
}

export interface CharMemoryEntry {
  err: number;
  streakOk: number;
  lastPy: string;
  lastCode: string;
  srsStage: number;
  nextReviewAt: number;
  lastPracticedAt: number;
}

export interface SessionLogEntry {
  sessionId: string;
  date: string;
  schemeId: SchemeId;
  chars: number;
  correct: number;
  wrong: number;
  wpm: number;
  finishedAt: number;
}

export interface DailyRecord {
  sessions: number;
  chars: number;
  correct: number;
  wrong: number;
  wpmSum: number;
}

export interface AiMemo {
  date: string;
  text: string;
}

export interface UserArchive {
  schemaVersion: 2;
  updatedAt: number;
  phoneticDiagStats: Record<PhoneticDimKey, DiagBucket>;
  motorDiagStatsByScheme: Record<string, Record<MotorDimKey, DiagBucket>>;
  keyStatsByScheme: Record<string, Record<string, KeyStat>>;
  charMemory: Record<string, CharMemoryEntry>;
  sessionLogs: SessionLogEntry[];
  dailyHistory: Record<string, DailyRecord>;
  aiMemos: AiMemo[];
  customMistakes: string[];
  customSchemes?: CustomShuangpinScheme[];
  deletedCustomSchemeIds?: Record<string, number>;
}
