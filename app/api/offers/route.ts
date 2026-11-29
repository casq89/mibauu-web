import { handleAuthed } from '@/server/http/handler';
import { created, ok } from '@/server/http/responses';
import { formFields, formFile, readFormData, validate } from '@/server/http/validation';
import { offerSchema } from '@/server/modules/offers/offers.schemas';
import { offersService } from '@/server/modules/offers/offers.service';

export const GET = handleAuthed(async () => ok(await offersService.list()));

export const POST = handleAuthed(async (req) => {
  const formData = await readFormData(req);
  const input = validate(offerSchema, formFields(formData));
  return created(await offersService.create(input, formFile(formData, 'image')));
});
