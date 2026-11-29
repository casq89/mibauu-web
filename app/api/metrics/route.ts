import { handleAuthed } from '@/server/http/handler';
import { ok } from '@/server/http/responses';
import { validate } from '@/server/http/validation';
import { metricsQuerySchema } from '@/server/modules/metrics/metrics.schemas';
import { metricsService } from '@/server/modules/metrics/metrics.service';

/** Sales metrics for the dashboard: `?range=7d|30d|90d|12m` (default 30d). */
export const GET = handleAuthed(async (req) => {
  const { range } = validate(metricsQuerySchema, Object.fromEntries(req.nextUrl.searchParams));
  return ok(await metricsService.sales(range));
});
