import type { EnvMap } from '../../api/_rateLimit';
import { handleWeeklyBoardRequest } from '../../api/weekly-board';

interface CfPagesContext {
  request: Request;
  env?: EnvMap;
}

export async function onRequestGet(context: CfPagesContext): Promise<Response> {
  return handleWeeklyBoardRequest(context.request, context.env);
}
