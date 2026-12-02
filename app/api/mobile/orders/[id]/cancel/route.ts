import { handle } from '@/server/http/handler';
import { parseId } from '@/server/http/params';
import { ok } from '@/server/http/responses';
import { orderTokenOf } from '@/server/modules/payments/order-token';
import { paymentsService } from '@/server/modules/payments/payments.service';

type Params = { id: string };

/** Public with the order's token: the customer gives up an unpaid order (stock back). */
export const POST = handle<Params>(async (req, { params }) => {
  const id = parseId((await params).id, 'order');
  return ok(await paymentsService.cancelByCustomer(id, orderTokenOf(req)));
});
