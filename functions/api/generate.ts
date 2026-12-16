import vercelEdgeHandler from '../../api/generate';

interface CfPagesContext {
  request: Request;
  env?: Record<string, string | undefined>;
}

export async function onRequestPost(context: CfPagesContext): Promise<Response> {
  // Bridge Cloudflare Pages env into globalThis.process.env if available
  const g = globalThis as unknown as {
    process?: { env?: Record<string, string | undefined> };
  };
  if (context.env) {
    if (!g.process) g.process = { env: {} };
    g.process.env = { ...(g.process.env || {}), ...context.env };
  }
  return vercelEdgeHandler(context.request);
}
