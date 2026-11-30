import { handle } from '@/server/http/handler';
import { parseId } from '@/server/http/params';
import { ok } from '@/server/http/responses';
import { productsService } from '@/server/modules/products/products.service';

type Params = { id: string };

export const GET = handle<Params>(async (_req, { params }) => {
  const id = parseId((await params).id, 'product');
  return ok(await productsService.getAvailableById(id));
});
