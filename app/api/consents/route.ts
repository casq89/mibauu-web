import { handleAuthed } from '@/server/http/handler';
import { ok } from '@/server/http/responses';
import { consentsService } from '@/server/modules/consents/consents.service';

export const GET = handleAuthed(async () => ok(await consentsService.list()));
