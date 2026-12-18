import { handleAiDiagnoseRequest, type EnvMap } from '../../api/ai-diagnose';

interface CfPagesContext {
  request: Request;
  env?: EnvMap;
}

export async function onRequestPost(context: CfPagesContext): Promise<Response> {
  return handleAiDiagnoseRequest(context.request, context.env);
}
