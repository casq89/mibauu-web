import { handle } from '@/server/http/handler';
import { ok } from '@/server/http/responses';
import { consentsService } from '@/server/modules/consents/consents.service';

type Params = { deviceId: string };

export const GET = handle<Params>(async (_req, { params }) => {
  const { deviceId } = await params;
  return ok(await consentsService.getByDeviceId(deviceId));
});
