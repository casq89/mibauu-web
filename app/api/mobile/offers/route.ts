import { handle } from '@/server/http/handler';
import { ok } from '@/server/http/responses';
import { offersService } from '@/server/modules/offers/offers.service';

export const GET = handle(async () => ok(await offersService.listEnabled()));
