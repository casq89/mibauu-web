import { handleAuthed } from '@/server/http/handler';
import { parseId } from '@/server/http/params';
import { ok } from '@/server/http/responses';
import { formFields, formFile, readFormData, validate } from '@/server/http/validation';
import { updateProductSchema } from '@/server/modules/products/products.schemas';
import { productsService } from '@/server/modules/products/products.service';

type Params = { id: string };

export const GET = handleAuthed<Params>(async (_req, { params }) => {
  const id = parseId((await params).id, 'product');
  return ok(await productsService.getById(id));
});

export const PUT = handleAuthed<Params>(async (req, { params }) => {
  const id = parseId((await params).id, 'product');
  const formData = await readFormData(req);
  const input = validate(updateProductSchema, formFields(formData));
  return ok(await productsService.update(id, input, formFile(formData, 'image')));
});

export const DELETE = handleAuthed<Params>(async (_req, { params }) => {
  const id = parseId((await params).id, 'product');
  return ok(await productsService.remove(id));
});
