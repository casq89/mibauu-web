import { handleAuthed } from '@/server/http/handler';
import { created, ok } from '@/server/http/responses';
import { formFields, formFile, readFormData, validate } from '@/server/http/validation';
import { createProductSchema } from '@/server/modules/products/products.schemas';
import { productsService } from '@/server/modules/products/products.service';

export const GET = handleAuthed(async () => ok(await productsService.list()));

export const POST = handleAuthed(async (req) => {
  const formData = await readFormData(req);
  const input = validate(createProductSchema, formFields(formData));
  return created(await productsService.create(input, formFile(formData, 'image')));
});
