import { handle } from '@/server/http/handler';
import { parseId } from '@/server/http/params';
import { created } from '@/server/http/responses';
import { orderTokenOf } from '@/server/modules/payments/order-token';
import { paymentsService } from '@/server/modules/payments/payments.service';

type Params = { id: string };

/** Public with the order's token: a new checkout link for an unpaid order. */
export const POST = handle<Params>(async (req, { params }) => {
  const id = parseId((await params).id, 'order');
  return created(await paymentsService.retry(id, orderTokenOf(req)));
});
