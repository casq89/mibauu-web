import { handleOptionalCustomer } from '@/server/http/handler';
import { created } from '@/server/http/responses';
import { readJson, validate } from '@/server/http/validation';
import { createOrderSchema } from '@/server/modules/orders/orders.schemas';
import { ordersService } from '@/server/modules/orders/orders.service';
import { ensurePaymentSweeper } from '@/server/modules/payments/payments.sweeper';

/**
 * Public: the mobile app places an order (stock is reserved). It starts `awaiting_payment`;
 * the response carries the Wompi checkout link and the order's `access_token`.
 */
export const POST = handleOptionalCustomer(async (req, { customer }) => {
  ensurePaymentSweeper();
  const input = validate(createOrderSchema, await readJson(req));
  return created(await ordersService.create({ ...input, customer_id: customer?.id }));
});
