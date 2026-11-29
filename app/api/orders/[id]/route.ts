import { handleAuthed } from '@/server/http/handler';
import { parseId } from '@/server/http/params';
import { ok } from '@/server/http/responses';
import { readJson, validate } from '@/server/http/validation';
import { updateOrderStatusSchema } from '@/server/modules/orders/orders.schemas';
import { ordersService } from '@/server/modules/orders/orders.service';

type Params = { id: string };

export const GET = handleAuthed<Params>(async (_req, { params }) => {
  const id = parseId((await params).id, 'order');
  return ok(await ordersService.getById(id));
});

/** Only the status can change; cancelling gives the stock back. */
export const PUT = handleAuthed<Params>(async (req, { params }) => {
  const id = parseId((await params).id, 'order');
  const { status } = validate(updateOrderStatusSchema, await readJson(req));
  return ok(await ordersService.updateStatus(id, status));
});
