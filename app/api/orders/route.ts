import { handleAuthed } from '@/server/http/handler';
import { ok } from '@/server/http/responses';
import { ordersService } from '@/server/modules/orders/orders.service';

/** Newest first, each order with its items. */
export const GET = handleAuthed(async () => ok(await ordersService.list()));
