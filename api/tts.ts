export const config = {
  runtime: 'edge'
};

export type EnvMap = Record<string, unknown>;

function getEnv(name: string, env?: EnvMap): string {
  const fromArg = env?.[name];
  if (typeof fromArg === 'string' && fromArg.trim()) {
    return fromArg.trim();
  }
  const g = globalThis as unknown as {
    process?: { env?: Record<string, string | undefined> };
  };
  return (g.process?.env?.[name] || '').trim();
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function handleTtsRequest(
  text: string,
  rate: number,
  env?: EnvMap
): Promise<Response> {
  const cleanText = text.trim().slice(0, 24);
  if (!cleanText) {
    return new Response(JSON.stringify({ error: 'Missing text' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const azureKey = getEnv('AZURE_SPEECH_KEY', env);
  const azureRegion = getEnv('AZURE_SPEECH_REGION', env);
  const voiceName = getEnv('TTS_VOICE', env) || 'zh-CN-XiaoxiaoNeural';

  // Path A: Azure Cognitive Services Neural TTS (gentle primary-school teacher tone)
  if (azureKey && azureRegion) {
    const ratePct = Math.round((Math.max(0.6, Math.min(1.2, rate)) - 1) * 100);
    const rateAttr = `${ratePct >= 0 ? '+' : ''}${ratePct}%`;
    const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="zh-CN">
  <voice name="${escapeXml(voiceName)}">
    <mstts:express-as style="gentle">
      <prosody rate="${rateAttr}">${escapeXml(cleanText)}</prosody>
    </mstts:express-as>
  </voice>
</speak>`;

    try {
      const resp = await fetch(
        `https://${azureRegion}.tts.speech.microsoft.com/cognitiveservices/v1`,
        {
          method: 'POST',
          headers: {
            'Ocp-Apim-Subscription-Key': azureKey,
            'Content-Type': 'application/ssml+xml',
            'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
            'User-Agent': 'shuangpin-pulse-edge'
          },
          body: ssml
        }
      );

      if (resp.ok && resp.body) {
        return new Response(resp.body, {
          status: 200,
          headers: {
            'Content-Type': 'audio/mpeg',
            'Cache-Control': 'public, max-age=31536000, immutable'
          }
        });
      }
    } catch {
      return new Response(JSON.stringify({ error: 'Azure TTS request failed' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  }

  // Path B: OpenAI-compatible TTS endpoint (e.g. SiliconFlow / edge-tts proxy / OpenAI)
  const ttsApiUrl = getEnv('TTS_API_URL', env);
  const ttsApiKey = getEnv('TTS_API_KEY', env);
  if (ttsApiUrl) {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };
      if (ttsApiKey) {
        headers.Authorization = `Bearer ${ttsApiKey}`;
      }
      const resp = await fetch(ttsApiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: getEnv('TTS_MODEL', env) || 'tts-1',
          voice: voiceName,
          input: cleanText,
          speed: rate
        })
      });

      if (resp.ok && resp.body) {
        return new Response(resp.body, {
          status: 200,
          headers: {
            'Content-Type': resp.headers.get('Content-Type') || 'audio/mpeg',
            'Cache-Control': 'public, max-age=31536000, immutable'
          }
        });
      }
    } catch {
      return new Response(JSON.stringify({ error: 'TTS upstream failed' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  }

  return new Response(JSON.stringify({ error: 'Edge TTS not configured' }), {
    status: 503,
    headers: { 'Content-Type': 'application/json' }
  });
}

export async function handleTtsEntry(
  req: Request,
  env?: EnvMap
): Promise<Response> {
  if (req.method === 'GET') {
    const url = new URL(req.url);
    const text = url.searchParams.get('text') || '';
    const rate = Number(url.searchParams.get('rate') || '0.9');
    return handleTtsRequest(text, Number.isFinite(rate) ? rate : 0.9, env);
  }

  if (req.method === 'POST') {
    try {
      const body = (await req.json()) as { text?: string; rate?: number };
      return handleTtsRequest(
        String(body.text || ''),
        typeof body.rate === 'number' ? body.rate : 0.9,
        env
      );
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  }

  return new Response(JSON.stringify({ error: 'Method Not Allowed' }), {
    status: 405,
    headers: { 'Content-Type': 'application/json' }
  });
}

export default async function handler(req: Request): Promise<Response> {
  return handleTtsEntry(req);
}
