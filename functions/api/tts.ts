import type { EnvMap } from '../../api/_rateLimit';
import { handleTtsRequest } from '../../api/tts';

interface CfPagesContext {
  request: Request;
  env?: EnvMap;
}

export async function onRequestGet(context: CfPagesContext): Promise<Response> {
  return handleTtsRequest(context.request, context.env);
}

export async function onRequestPost(context: CfPagesContext): Promise<Response> {
  return handleTtsRequest(context.request, context.env);
}
