import { handleAuthed } from '@/server/http/handler';
import { parseId } from '@/server/http/params';
import { ok } from '@/server/http/responses';
import { formFields, formFile, readFormData, validate } from '@/server/http/validation';
import { offerSchema } from '@/server/modules/offers/offers.schemas';
import { offersService } from '@/server/modules/offers/offers.service';

type Params = { id: string };

export const GET = handleAuthed<Params>(async (_req, { params }) => {
  const id = parseId((await params).id, 'offer');
  return ok(await offersService.getById(id));
});

export const PUT = handleAuthed<Params>(async (req, { params }) => {
  const id = parseId((await params).id, 'offer');
  const formData = await readFormData(req);
  const input = validate(offerSchema, formFields(formData));
  return ok(await offersService.update(id, input, formFile(formData, 'image')));
});

export const DELETE = handleAuthed<Params>(async (_req, { params }) => {
  const id = parseId((await params).id, 'offer');
  return ok(await offersService.remove(id));
});
