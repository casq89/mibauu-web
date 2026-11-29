import { handleAuthed } from '@/server/http/handler';
import { parseId } from '@/server/http/params';
import { ok } from '@/server/http/responses';
import { formFields, formFile, readFormData, validate } from '@/server/http/validation';
import { updateCategorySchema } from '@/server/modules/categories/categories.schemas';
import { categoriesService } from '@/server/modules/categories/categories.service';

type Params = { id: string };

export const GET = handleAuthed<Params>(async (_req, { params }) => {
  const id = parseId((await params).id, 'category');
  return ok(await categoriesService.getById(id));
});

export const PUT = handleAuthed<Params>(async (req, { params }) => {
  const id = parseId((await params).id, 'category');
  const formData = await readFormData(req);
  const patch = validate(updateCategorySchema, formFields(formData));
  return ok(await categoriesService.update(id, patch, formFile(formData, 'image')));
});

export const DELETE = handleAuthed<Params>(async (_req, { params }) => {
  const id = parseId((await params).id, 'category');
  return ok(await categoriesService.remove(id));
});
