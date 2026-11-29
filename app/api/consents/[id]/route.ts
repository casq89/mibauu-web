import { handleAuthed } from '@/server/http/handler';
import { parseId } from '@/server/http/params';
import { ok } from '@/server/http/responses';
import { consentsService } from '@/server/modules/consents/consents.service';

type Params = { id: string };

export const GET = handleAuthed<Params>(async (_req, { params }) => {
  const id = parseId((await params).id, 'consent');
  return ok(await consentsService.getById(id));
});
