import { handle } from '@/server/http/handler';
import { parseId } from '@/server/http/params';
import { ok } from '@/server/http/responses';
import { orderTokenOf } from '@/server/modules/payments/order-token';
import { paymentsService } from '@/server/modules/payments/payments.service';
import { ensurePaymentSweeper } from '@/server/modules/payments/payments.sweeper';

type Params = { id: string };

/** Public with the order's token (`X-Order-Token`): the app's view of one of its orders. */
export const GET = handle<Params>(async (req, { params }) => {
  ensurePaymentSweeper();
  const id = parseId((await params).id, 'order');
  return ok(await paymentsService.getForCustomer(id, orderTokenOf(req)));
});
