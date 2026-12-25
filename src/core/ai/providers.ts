import type { ByokConfig } from './types';

export interface ParsedAiPayload {
  title: string;
  focus: string;
  comment: string;
  tips: string[];
  text: string;
}

export function parseAndSanitizeAiJson(rawText: string): ParsedAiPayload {
  const match = String(rawText || '').match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error('返回内容不是有效 JSON');
  }
  const parsed = JSON.parse(match[0]) as Partial<ParsedAiPayload>;
  const cleanText = String(parsed.text || '')
    .replace(/[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim();

  const hanCount = (cleanText.match(/[\u4e00-\u9fa5]/g) || []).length;
  if (hanCount < 15) {
    throw new Error('生成短文的有效汉字过少');
  }

  return {
    title: String(parsed.title || '专属靶向短文').trim(),
    focus: String(parsed.focus || '基于个人 9 维弱点定制').trim(),
    comment: String(parsed.comment || '').trim(),
    tips: Array.isArray(parsed.tips)
      ? parsed.tips.map((t) => String(t).trim()).filter(Boolean).slice(0, 3)
      : [],
    text: cleanText
  };
}

export async function callGeminiByok(
  prompt: string,
  config: ByokConfig,
  fetchImpl: typeof fetch = fetch
): Promise<ParsedAiPayload> {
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
        temperature: 0.7
      }
    })
  });

  if (!resp.ok) {
    throw new Error(`Gemini HTTP ${resp.status}`);
  }

  const data = (await resp.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return parseAndSanitizeAiJson(rawText);
}

export async function callOpenAiCompatibleByok(
  prompt: string,
  config: ByokConfig,
  fetchImpl: typeof fetch = fetch
): Promise<ParsedAiPayload> {
  const base = (config.baseUrl || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
  const url = `${base}/chat/completions`;
  const model = (config.model || 'deepseek-chat').trim();

  const resp = await fetchImpl(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey.trim()}`
    },
    body: JSON.stringify({
      model,
      temperature: 0.7,
      messages: [
        {
          role: 'system',
          content: '你是中文双拼私人教练，只输出合法 JSON，严禁输出任何拼音或双拼编码。'
        },
        { role: 'user', content: prompt }
      ]
    })
  });

  if (!resp.ok) {
    throw new Error(`OpenAI Compatible HTTP ${resp.status}`);
  }

  const data = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const rawText = data?.choices?.[0]?.message?.content || '';
  return parseAndSanitizeAiJson(rawText);
}
