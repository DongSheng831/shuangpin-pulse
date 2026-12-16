import vercelTtsHandler from '../../api/tts';

interface CfPagesContext {
  request: Request;
  env?: Record<string, string | undefined>;
}

export async function onRequest(context: CfPagesContext): Promise<Response> {
  const g = globalThis as unknown as {
    process?: { env?: Record<string, string | undefined> };
  };
  if (context.env) {
    if (!g.process) g.process = { env: {} };
    g.process.env = { ...(g.process.env || {}), ...context.env };
  }
  return vercelTtsHandler(context.request);
}
