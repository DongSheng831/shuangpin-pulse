import type { ShuangpinScheme } from '../schemes/types';
import { runLocalEnhancedDiagnosis } from './localMentorEngine';
import {
  buildMentorDiagnosisPrompt,
  type DiagnosisTelemetryPayload
} from './telemetry';
import type { ByokConfig } from './types';

export type MentorDiagnosisSource = 'l1_byok' | 'l2_edge' | 'l3_local';

export interface MentorDiagnosisCardData {
  source: MentorDiagnosisSource;
  sourceBadge: string;
  fallbackReason?: string;
  rootCauseAnalysis: string;
  fixTips: string[];
  targetedDrillText: string;
  remainingQuota?: number;
  dailyLimit?: number;
}

export interface RunMentorDiagnosisParams {
  telemetry: DiagnosisTelemetryPayload;
  scheme: ShuangpinScheme;
  byokConfig: ByokConfig;
  accessToken?: string | null;
  fetchImpl?: typeof fetch;
}

const L2_QUOTA_CACHE_KEY = 'shuangpin_pulse_l2_quota_v1';
let l2BurstCooldownUntilMs = 0;

function getShanghaiQuotaDateStr(): string {
  const nowUtcMs = Date.now() + 8 * 3600 * 1000;
  return new Date(nowUtcMs).toISOString().slice(0, 10);
}

function isL2QuotaExhaustedToday(): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    const raw = localStorage.getItem(L2_QUOTA_CACHE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { date?: string; exhausted?: boolean };
    return parsed.date === getShanghaiQuotaDateStr() && Boolean(parsed.exhausted);
  } catch {
    return false;
  }
}

function markL2QuotaExhaustedToday(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(
      L2_QUOTA_CACHE_KEY,
      JSON.stringify({ date: getShanghaiQuotaDateStr(), exhausted: true })
    );
  } catch {
    // Ignore storage errors
  }
}

export function parseMentorDiagnosisJson(rawText: string): {
  rootCauseAnalysis: string;
  fixTips: string[];
  targetedDrillText: string;
} {
  const match = String(rawText || '').match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error('返回内容不是有效 JSON');
  }
  const parsed = JSON.parse(match[0]) as {
    rootCauseAnalysis?: string;
    fixTips?: string[];
    targetedDrillText?: string;
  };
  const cleanText = String(parsed.targetedDrillText || '')
    .replace(/[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim();
  const hanCount = (cleanText.match(/[\u4e00-\u9fa5]/g) || []).length;
  if (hanCount < 25) {
    throw new Error('生成短文的有效汉字过少');
  }
  const rootCauseAnalysis = String(parsed.rootCauseAnalysis || '').trim();
  if (!rootCauseAnalysis) {
    throw new Error('缺少根因分析');
  }

  return {
    rootCauseAnalysis,
    fixTips: Array.isArray(parsed.fixTips)
      ? parsed.fixTips.map((t) => String(t).trim()).filter(Boolean).slice(0, 3)
      : [],
    targetedDrillText: cleanText
  };
}

async function callByokMentorDiagnosis(
  prompt: string,
  config: ByokConfig,
  fetchImpl: typeof fetch
): Promise<{
  rootCauseAnalysis: string;
  fixTips: string[];
  targetedDrillText: string;
}> {
  if (config.provider === 'gemini') {
    const model = (config.model || 'gemini-2.5-flash').trim();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(config.apiKey.trim())}`;
    const resp = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.65
        }
      })
    });
    if (!resp.ok) throw new Error(`Gemini HTTP ${resp.status}`);
    const data = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return parseMentorDiagnosisJson(
      data?.candidates?.[0]?.content?.parts?.[0]?.text || ''
    );
  }

  const base = (config.baseUrl || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
  const model = (config.model || 'deepseek-chat').trim();
  const resp = await fetchImpl(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey.trim()}`
    },
    body: JSON.stringify({
      model,
      temperature: 0.65,
      messages: [
        {
          role: 'system',
          content:
            '你是中文双拼私人教练，只输出合法 JSON，严禁在 targetedDrillText 中输出任何拼音或双拼编码。'
        },
        { role: 'user', content: prompt }
      ]
    })
  });
  if (!resp.ok) throw new Error(`OpenAI HTTP ${resp.status}`);
  const data = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return parseMentorDiagnosisJson(data?.choices?.[0]?.message?.content || '');
}

/**
 * 4-Level Seamless AI Diagnosis Router:
 * L1: User BYOK (localStorage only, direct browser call)
 * L2: Site-owner rate-limited Edge proxy (/api/ai-diagnose, always HTTP 200)
 * L3: Offline local enhanced weakness engine (zero-latency fallback)
 * L4: Copy structured Prompt / paste AI drill text (in MentorDiagnosisCard UI)
 */
export async function runMentorDiagnosis(
  params: RunMentorDiagnosisParams
): Promise<MentorDiagnosisCardData> {
  const {
    telemetry,
    scheme,
    byokConfig,
    accessToken,
    fetchImpl = fetch
  } = params;
  const prompt = buildMentorDiagnosisPrompt(telemetry);

  // L1: BYOK
  if (byokConfig.apiKey && byokConfig.apiKey.trim()) {
    try {
      const parsed = await callByokMentorDiagnosis(prompt, byokConfig, fetchImpl);
      const modelName =
        (byokConfig.model || '').trim() ||
        (byokConfig.provider === 'gemini' ? 'gemini-2.5-flash' : 'deepseek-chat');
      return {
        source: 'l1_byok',
        sourceBadge: `L1 · 我的 API · ${modelName}`,
        ...parsed
      };
    } catch {
      return runLocalEnhancedDiagnosis(telemetry, scheme, 'byok_failed');
    }
  }

  // L2: Edge Proxy (/api/ai-diagnose)
  if (!isL2QuotaExhaustedToday() && Date.now() >= l2BurstCooldownUntilMs) {
    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller
      ? setTimeout(() => controller.abort(), 10000)
      : null;

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }
      const resp = await fetchImpl('/api/ai-diagnose', {
        method: 'POST',
        signal: controller?.signal,
        headers,
        body: JSON.stringify({ prompt, schemeId: scheme.id })
      });
      const ct = (resp.headers.get('content-type') || '').toLowerCase();
      if (resp.ok && ct.includes('application/json')) {
        const data = (await resp.json()) as {
          available?: boolean;
          fallbackReason?: string;
          retryAfterSec?: number;
          rootCauseAnalysis?: string;
          fixTips?: string[];
          targetedDrillText?: string;
          remainingQuota?: number;
          dailyLimit?: number;
        };
        if (data.available) {
          const parsed = parseMentorDiagnosisJson(JSON.stringify(data));
          const limit = data.dailyLimit ?? 3;
          const rem =
            typeof data.remainingQuota === 'number' ? data.remainingQuota : '?';
          return {
            source: 'l2_edge',
            sourceBadge: `L2 · 站长免费 AI · 今日剩 ${rem}/${limit} 次`,
            remainingQuota: data.remainingQuota,
            dailyLimit: limit,
            ...parsed
          };
        }
        if (data.fallbackReason === 'quota_exceeded') {
          markL2QuotaExhaustedToday();
        } else if (data.fallbackReason === 'rate_limited') {
          const waitSec = Math.max(15, Number(data.retryAfterSec || 60));
          l2BurstCooldownUntilMs = Date.now() + waitSec * 1000;
        }
        return runLocalEnhancedDiagnosis(
          telemetry,
          scheme,
          data.fallbackReason || 'edge_unavailable'
        );
      }
      if (resp.status === 429) {
        l2BurstCooldownUntilMs = Date.now() + 60_000;
      }
    } catch {
      // Seamless fallback to L3
    } finally {
      if (timeoutId !== null) clearTimeout(timeoutId);
    }
  }

  // L3: Local Enhanced Weakness Engine
  return runLocalEnhancedDiagnosis(telemetry, scheme, 'local_fallback');
}
