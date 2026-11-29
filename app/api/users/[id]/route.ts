import { handleAdmin } from '@/server/http/handler';
import { parseId } from '@/server/http/params';
import { ok } from '@/server/http/responses';
import { readJson, validate } from '@/server/http/validation';
import { updateUserSchema } from '@/server/modules/users/users.schemas';
import { usersService } from '@/server/modules/users/users.service';

type Params = { id: string };

export const GET = handleAdmin<Params>(async (_req, { params }) => {
  const id = parseId((await params).id, 'user');
  return ok(await usersService.getById(id));
});

export const PUT = handleAdmin<Params>(async (req, { params, user }) => {
  const id = parseId((await params).id, 'user');
  const input = validate(updateUserSchema, await readJson(req));
  return ok(await usersService.update(user, id, input));
});

export const DELETE = handleAdmin<Params>(async (_req, { params, user }) => {
  const id = parseId((await params).id, 'user');
  return ok(await usersService.remove(user, id));
});
