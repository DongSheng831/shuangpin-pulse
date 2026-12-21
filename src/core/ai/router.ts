import type { UserArchive } from '../memory/types';
import type { ShuangpinScheme } from '../schemes/types';
import { buildWeaknessPrompt } from './promptBuilder';
import {
  callGeminiByok,
  callOpenAiCompatibleByok,
  parseAndSanitizeAiJson
} from './providers';
import type { ByokConfig, TargetedTrainingResponse } from './types';

export interface RouteTrainingParams {
  archive: UserArchive;
  scheme: ShuangpinScheme;
  byokConfig: ByokConfig;
  accessToken?: string | null;
  fetchImpl?: typeof fetch;
  now?: number;
}

/**
 * Transparent 3-step AI router (never fakes AI with local templates):
 * 1. BYOK user key (Gemini / OpenAI compatible)
 * 2. Site owner free Edge proxy (/api/generate)
 * 3. Clear modal guidance (configure BYOK or copy 7-dim weakness Prompt)
 */
export async function generateTargetedTraining(
  params: RouteTrainingParams
): Promise<TargetedTrainingResponse> {
  const {
    archive,
    scheme,
    byokConfig,
    accessToken,
    fetchImpl = fetch,
    now = Date.now()
  } = params;

  const prompt = buildWeaknessPrompt(archive, scheme, now);

  // Step 1: BYOK
  if (byokConfig.apiKey && byokConfig.apiKey.trim()) {
    try {
      const parsed =
        byokConfig.provider === 'gemini'
          ? await callGeminiByok(prompt, byokConfig, fetchImpl)
          : await callOpenAiCompatibleByok(prompt, byokConfig, fetchImpl);
      const modelName =
        (byokConfig.model || '').trim() ||
        (byokConfig.provider === 'gemini' ? 'gemini-2.5-flash' : 'deepseek-chat');
      return {
        ok: true,
        result: {
          ...parsed,
          title: `AI 特训 · ${parsed.title}`,
          source: 'byok',
          engineLabel: `我的 API · ${modelName}`
        }
      };
    } catch {
      return {
        ok: false,
        reason: 'byok_failed',
        message: '自定义 API 请求失败，请检查 Key、模型名称或网络设置'
      };
    }
  }

  // Step 2: Edge Proxy (/api/generate)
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

    const resp = await fetchImpl('/api/generate', {
      method: 'POST',
      signal: controller?.signal,
      headers,
      body: JSON.stringify({
        prompt,
        schemeId: scheme.id
      })
    });

    const ct = (resp.headers.get('content-type') || '').toLowerCase();
    if (resp.ok && ct.includes('application/json')) {
      const data = (await resp.json()) as {
        title?: string;
        focus?: string;
        comment?: string;
        tips?: string[];
        text?: string;
        remainingQuota?: number;
        dailyLimit?: number;
      };
      const parsed = parseAndSanitizeAiJson(JSON.stringify(data));
      const limit = data.dailyLimit ?? 3;
      const rem =
        typeof data.remainingQuota === 'number' ? data.remainingQuota : '?';
      return {
        ok: true,
        result: {
          ...parsed,
          title: `AI 特训 · ${parsed.title}`,
          source: 'edge',
          engineLabel: `站长免费 AI · 今日剩 ${rem}/${limit} 次`,
          remainingQuota: data.remainingQuota,
          dailyLimit: limit
        }
      };
    }

    if (resp.status === 429) {
      return {
        ok: false,
        reason: 'quota_exceeded',
        message: '请求过于频繁或今日站长免费 AI 次数已用完，请稍后重试或使用自己的 Key / 离线复制 Prompt。'
      };
    }

    if (ct.includes('application/json')) {
      let errDetail = '';
      try {
        const errBody = (await resp.json()) as { error?: string };
        errDetail = errBody?.error || '';
      } catch {
        errDetail = '';
      }
      if (resp.status === 503) {
        return {
          ok: false,
          reason: 'edge_unavailable',
          message:
            '当前站点尚未配置站长免费 AI 密钥（AI_API_KEY）；你可以在下方填入自己的 Key 或使用免 Key 复制 Prompt。'
        };
      }
      if (resp.status === 502) {
        return {
          ok: false,
          reason: 'edge_unavailable',
          message: `免费 AI 上游服务暂不可用（${errDetail || 'HTTP 502'}），请稍后重试或使用自己的 Key。`
        };
      }
    }

    return {
      ok: false,
      reason: 'edge_unavailable',
      message:
        '当前为本地纯前端预览，部署并配置站长 API Key 后自动开启每日 3 次免费体验；你现在可以先在下方填入自己的 Key 或使用免 Key 复制 Prompt 测试。'
    };
  } catch {
    return {
      ok: false,
      reason: 'edge_unavailable',
      message:
        '当前为本地纯前端预览，部署并配置站长 API Key 后自动开启每日 3 次免费体验；你现在可以先在下方填入自己的 Key 或使用免 Key 复制 Prompt 测试。'
    };
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
}
