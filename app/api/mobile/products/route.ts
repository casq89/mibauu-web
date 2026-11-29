import { handle } from '@/server/http/handler';
import { ok } from '@/server/http/responses';
import { validate } from '@/server/http/validation';
import { mobileProductsQuerySchema } from '@/server/modules/products/products.schemas';
import { productsService } from '@/server/modules/products/products.service';

// Public endpoint for the mobile app: only enabled products with stock.
export const GET = handle(async (req) => {
  const filters = validate(
    mobileProductsQuerySchema,
    Object.fromEntries(req.nextUrl.searchParams)
  );
  return ok(await productsService.listAvailable(filters));
});
