import { handle } from '@/server/http/handler';
import { parseId } from '@/server/http/params';
import { ok } from '@/server/http/responses';
import { readJson, validate } from '@/server/http/validation';
import { decrementStockSchema } from '@/server/modules/products/products.schemas';
import { productsService } from '@/server/modules/products/products.service';

type Params = { id: string };

export const GET = handle<Params>(async (_req, { params }) => {
  const id = parseId((await params).id, 'product');
  return ok(await productsService.getAvailableById(id));
});

/** Body `{ stock: n }` subtracts n units (used by the mobile app on purchase). */
export const PUT = handle<Params>(async (req, { params }) => {
  const id = parseId((await params).id, 'product');
  const { stock } = validate(decrementStockSchema, await readJson(req));
  return ok(await productsService.decrementStock(id, stock));
});
