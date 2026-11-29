import { handleAuthed } from '@/server/http/handler';
import { created, ok } from '@/server/http/responses';
import { formFields, formFile, readFormData, validate } from '@/server/http/validation';
import { createCategorySchema } from '@/server/modules/categories/categories.schemas';
import { categoriesService } from '@/server/modules/categories/categories.service';

export const GET = handleAuthed(async () => ok(await categoriesService.list()));

export const POST = handleAuthed(async (req) => {
  const formData = await readFormData(req);
  const input = validate(createCategorySchema, formFields(formData));
  return created(await categoriesService.create(input, formFile(formData, 'image')));
});
