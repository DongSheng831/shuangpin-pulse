export type ByokProvider = 'gemini' | 'openai';

export interface ByokConfig {
  provider: ByokProvider;
  apiKey: string;
  baseUrl: string;
  model: string;
}

export type TrainingSource = 'byok' | 'edge';

export type AiUnavailableReason =
  | 'byok_failed'
  | 'quota_exceeded'
  | 'edge_unavailable';

export interface TrainingResult {
  title: string;
  focus: string;
  comment: string;
  tips: string[];
  text: string;
  source: TrainingSource;
  engineLabel: string;
  remainingQuota?: number;
  dailyLimit?: number;
}

export type TargetedTrainingResponse =
  | { ok: true; result: TrainingResult }
  | { ok: false; reason: AiUnavailableReason; message: string };

const BYOK_STORAGE_KEY = 'shuangpin_pulse_byok_v1';

export function createDefaultByokConfig(): ByokConfig {
  return {
    provider: 'gemini',
    apiKey: '',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat'
  };
}

export function loadByokConfig(): ByokConfig {
  try {
    const raw = localStorage.getItem(BYOK_STORAGE_KEY);
    if (!raw) return createDefaultByokConfig();
    const parsed = JSON.parse(raw) as Partial<ByokConfig>;
    return {
      ...createDefaultByokConfig(),
      ...parsed
    };
  } catch {
    return createDefaultByokConfig();
  }
}

export function saveByokConfig(cfg: ByokConfig): void {
  try {
    localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore localStorage errors
  }
}
