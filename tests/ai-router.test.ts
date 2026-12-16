import { describe, expect, it } from 'vitest';
import { handleGenerateRequest } from '../api/generate';
import { buildWeaknessPrompt } from '../src/core/ai/promptBuilder';
import { generateTargetedTraining } from '../src/core/ai/router';
import { createDefaultByokConfig } from '../src/core/ai/types';
import { createDefaultArchive } from '../src/core/memory/db';
import { getScheme } from '../src/core/schemes/registry';

describe('Transparent 3-Step AI Router & Prompt Safety', () => {
  it('builds weakness prompt forbidding any pinyin or shuangpin codes', () => {
    const archive = createDefaultArchive();
    archive.phoneticDiagStats.nasal.count = 5;
    const prompt = buildWeaknessPrompt(archive, getScheme('ms'));
    expect(prompt).toContain('微软双拼');
    expect(prompt).toContain('严禁输出任何拼音字母、声调或双拼编码');
  });

  it('Step 1: prioritizes L1 BYOK when key is configured and succeeds', async () => {
    const archive = createDefaultArchive();
    const scheme = getScheme('zrm');
    const byokConfig = {
      ...createDefaultByokConfig(),
      provider: 'openai' as const,
      apiKey: 'sk-test-123',
      model: 'deepseek-chat'
    };

    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  title: '专属测试',
                  focus: '前后鼻音',
                  comment: '注意区分前后鼻音。',
                  tips: ['口诀一', '口诀二'],
                  text: '清晨的宁静庭院里，微风轻轻吹过青青的草坪，大家心情格外舒畅。'
                })
              }
            }
          ]
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        }
      );

    const res = await generateTargetedTraining({
      archive,
      scheme,
      byokConfig,
      fetchImpl: mockFetch
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.result.source).toBe('byok');
      expect(res.result.engineLabel).toBe('我的 API · deepseek-chat');
      expect(res.result.text).toContain('清晨的宁静庭院里');
    }
  });

  it('Step 1 failure returns explicit byok_failed guidance instead of faking AI', async () => {
    const archive = createDefaultArchive();
    const scheme = getScheme('xiaohe');
    const byokConfig = {
      ...createDefaultByokConfig(),
      provider: 'gemini' as const,
      apiKey: 'bad-key'
    };

    const failingFetch: typeof fetch = async () =>
      new Response('Unauthorized', { status: 401 });

    const res = await generateTargetedTraining({
      archive,
      scheme,
      byokConfig,
      fetchImpl: failingFetch
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe('byok_failed');
    }
  });

  it('Step 2: calls Edge proxy with Bearer token and returns transparent quota stamp', async () => {
    const archive = createDefaultArchive();
    const scheme = getScheme('sogou');
    let capturedAuth = '';

    const okFetch: typeof fetch = async (_url, init) => {
      const headers = (init?.headers || {}) as Record<string, string>;
      capturedAuth = headers.Authorization || '';
      return new Response(
        JSON.stringify({
          title: '免费体验',
          focus: '平翘舌',
          comment: '注意翘舌键位。',
          tips: ['口诀一'],
          text: '智能制造工厂正在高速运转，工程师仔细检查着每一处传感器装置。',
          remainingQuota: 2,
          dailyLimit: 3
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    };

    const res = await generateTargetedTraining({
      archive,
      scheme,
      byokConfig: createDefaultByokConfig(),
      accessToken: 'jwt-token-abc',
      fetchImpl: okFetch
    });

    expect(capturedAuth).toBe('Bearer jwt-token-abc');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.result.source).toBe('edge');
      expect(res.result.engineLabel).toBe('站长免费 AI · 今日剩 2/3 次');
    }
  });

  it('Step 3: returns quota_exceeded on 429 and edge_unavailable when unconfigured', async () => {
    const archive = createDefaultArchive();
    const scheme = getScheme('zrm');

    const res429 = await generateTargetedTraining({
      archive,
      scheme,
      byokConfig: createDefaultByokConfig(),
      fetchImpl: async () =>
        new Response(JSON.stringify({ error: 'Daily free quota exceeded' }), {
          status: 429
        })
    });
    expect(res429.ok).toBe(false);
    if (!res429.ok) {
      expect(res429.reason).toBe('quota_exceeded');
    }

    const resOffline = await generateTargetedTraining({
      archive,
      scheme,
      byokConfig: createDefaultByokConfig(),
      fetchImpl: async () => {
        throw new Error('Network unreachable');
      }
    });
    expect(resOffline.ok).toBe(false);
    if (!resOffline.ok) {
      expect(resOffline.reason).toBe('edge_unavailable');
      expect(resOffline.message).toContain('本地纯前端预览');
    }

    // SPA fallback returning 200 text/html in local vite preview must trigger edge_unavailable
    const resHtmlFallback = await generateTargetedTraining({
      archive,
      scheme,
      byokConfig: createDefaultByokConfig(),
      fetchImpl: async () =>
        new Response('<!doctype html><html></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        })
    });
    expect(resHtmlFallback.ok).toBe(false);
    if (!resHtmlFallback.ok) {
      expect(resHtmlFallback.reason).toBe('edge_unavailable');
      expect(resHtmlFallback.message).toContain('本地纯前端预览');
    }
  });

  it('reads Cloudflare Pages non-enumerable Proxy context.env without returning 503', async () => {
    const proxyEnv = new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === 'AI_API_KEY') return 'sk-cf-secret-test';
          if (prop === 'AI_API_BASE_URL') return 'https://invalid.local/v1';
          return undefined;
        }
      }
    ) as Record<string, unknown>;

    const req = new Request('https://example.pages.dev/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: '测试短文生成' })
    });

    const resp = await handleGenerateRequest(req, proxyEnv);
    // Should NOT be 503 (env not configured); it should proceed to upstream fetch (502 in offline test)
    expect(resp.status).not.toBe(503);
  });
});
