import { handleAuthed } from '@/server/http/handler';
import { ok } from '@/server/http/responses';
import { ordersService } from '@/server/modules/orders/orders.service';
import { ensurePaymentSweeper } from '@/server/modules/payments/payments.sweeper';

/** Newest first, each order with its items and payment attempts. */
export const GET = handleAuthed(async () => {
  ensurePaymentSweeper();
  return ok(await ordersService.list());
});
