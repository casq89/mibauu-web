import { handle } from '@/server/http/handler';
import { parseId } from '@/server/http/params';
import { ok } from '@/server/http/responses';
import { categoriesService } from '@/server/modules/categories/categories.service';

type Params = { id: string };

export const GET = handle<Params>(async (_req, { params }) => {
  const id = parseId((await params).id, 'category');
  return ok(await categoriesService.getEnabledById(id));
});
