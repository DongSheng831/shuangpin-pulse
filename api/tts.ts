import {
  checkMemoryDailyLimit,
  checkSlidingWindowLimit,
  getEnv,
  getTodayBeijingStr,
  resolveClientIpHash,
  type EnvMap
} from './_rateLimit';

export const config = {
  runtime: 'edge'
};

function jsonErr(
  status: number,
  payload: Record<string, unknown>,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...extraHeaders
    }
  });
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function extractShortHanText(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const hanOnly = (trimmed.match(/[\u4e00-\u9fa5]/g) || []).join('');
  if (hanOnly.length === 0 || hanOnly.length > 4) return '';
  return hanOnly;
}

export async function handleTtsRequest(
  req: Request,
  env?: EnvMap,
  fetchImpl: typeof fetch = fetch
): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return jsonErr(405, { error: 'method_not_allowed' });
  }

  let rawText = '';
  if (req.method === 'GET') {
    try {
      const url = new URL(req.url);
      rawText = url.searchParams.get('text') || '';
    } catch {
      rawText = '';
    }
  } else {
    try {
      const body = (await req.json()) as { text?: string };
      rawText = body?.text || '';
    } catch {
      rawText = '';
    }
  }

  const text = extractShortHanText(rawText);
  if (!text) {
    return jsonErr(400, { error: 'invalid_text' });
  }

  const today = getTodayBeijingStr();
  const ipHash = await resolveClientIpHash(req, today, env);

  const burstLimit = Math.max(1, Number(getEnv('TTS_BURST_LIMIT', env) || '12'));
  const burstWindowMs =
    Math.max(5, Number(getEnv('TTS_BURST_WINDOW_SEC', env) || '60')) * 1000;
  const burst = checkSlidingWindowLimit(
    `tts_burst:${ipHash}`,
    burstWindowMs,
    burstLimit
  );
  if (!burst.allowed) {
    return jsonErr(
      429,
      { error: 'rate_limited', retryAfterSec: burst.retryAfterSec },
      { 'Retry-After': String(burst.retryAfterSec) }
    );
  }

  const dailyLimit = Math.max(1, Number(getEnv('TTS_DAILY_LIMIT', env) || '120'));
  const daily = checkMemoryDailyLimit(`tts_day:${today}:${ipHash}`, dailyLimit);
  if (!daily.allowed) {
    return jsonErr(
      429,
      { error: 'daily_quota_exceeded', retryAfterSec: 3600 },
      { 'Retry-After': '3600' }
    );
  }

  const customUpstream = getEnv('TTS_UPSTREAM_URL', env);
  const azureKey = getEnv('AZURE_SPEECH_KEY', env);
  const azureRegion = getEnv('AZURE_SPEECH_REGION', env);

  if (!customUpstream && (!azureKey || !azureRegion)) {
    return jsonErr(503, { error: 'tts_unavailable' });
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3500);

  try {
    let upstreamResp: Response;
    if (customUpstream) {
      const targetUrl = new URL(customUpstream);
      targetUrl.searchParams.set('text', text);
      targetUrl.searchParams.set('voice', 'zh-CN-XiaoxiaoNeural');
      const token = getEnv('TTS_UPSTREAM_TOKEN', env);
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      upstreamResp = await fetchImpl(targetUrl.toString(), {
        method: 'GET',
        signal: controller.signal,
        headers
      });
    } else {
      const ssml = `<speak version='1.0' xml:lang='zh-CN'><voice xml:lang='zh-CN' name='zh-CN-XiaoxiaoNeural'>${escapeXml(
        text
      )}</voice></speak>`;
      upstreamResp = await fetchImpl(
        `https://${encodeURIComponent(azureRegion)}.tts.speech.microsoft.com/cognitiveservices/v1`,
        {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Ocp-Apim-Subscription-Key': azureKey,
            'Content-Type': 'application/ssml+xml',
            'X-Microsoft-OutputFormat': 'audio-16khz-32kbitrate-mono-mp3'
          },
          body: ssml
        }
      );
    }

    if (!upstreamResp.ok) {
      return jsonErr(503, { error: 'tts_upstream_unavailable' });
    }

    const audioBytes = await upstreamResp.arrayBuffer();
    if (!audioBytes || audioBytes.byteLength === 0) {
      return jsonErr(503, { error: 'tts_empty_audio' });
    }

    return new Response(audioBytes, {
      status: 200,
      headers: {
        'Content-Type': upstreamResp.headers.get('content-type') || 'audio/mpeg',
        'Cache-Control': 'public, max-age=604800, immutable'
      }
    });
  } catch {
    return jsonErr(503, { error: 'tts_timeout_or_error' });
  } finally {
    clearTimeout(timeoutId);
  }
}

export default async function handler(req: Request): Promise<Response> {
  return handleTtsRequest(req);
}
