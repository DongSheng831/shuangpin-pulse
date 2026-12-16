import { handleGenerateRequest, type EnvMap } from '../../api/generate';

interface CfPagesContext {
  request: Request;
  env?: EnvMap;
}

export async function onRequestPost(context: CfPagesContext): Promise<Response> {
  return handleGenerateRequest(context.request, context.env);
}
