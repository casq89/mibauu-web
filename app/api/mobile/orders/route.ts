import { handle } from '@/server/http/handler';
import { created } from '@/server/http/responses';
import { readJson, validate } from '@/server/http/validation';
import { createOrderSchema } from '@/server/modules/orders/orders.schemas';
import { ordersService } from '@/server/modules/orders/orders.service';

/** Public: the mobile app places an order (stock is subtracted). */
export const POST = handle(async (req) => {
  const input = validate(createOrderSchema, await readJson(req));
  return created(await ordersService.create(input));
});
