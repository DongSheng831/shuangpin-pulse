import { handleTtsEntry, type EnvMap } from '../../api/tts';

interface CfPagesContext {
  request: Request;
  env?: EnvMap;
}

export async function onRequest(context: CfPagesContext): Promise<Response> {
  return handleTtsEntry(context.request, context.env);
}
