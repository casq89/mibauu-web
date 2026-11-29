import { handle } from '@/server/http/handler';
import { ok } from '@/server/http/responses';
import { categoriesService } from '@/server/modules/categories/categories.service';

export const GET = handle(async () => ok(await categoriesService.listEnabled()));
