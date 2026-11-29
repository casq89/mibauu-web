import { handleAdmin } from '@/server/http/handler';
import { created, ok } from '@/server/http/responses';
import { readJson, validate } from '@/server/http/validation';
import { createUserSchema } from '@/server/modules/users/users.schemas';
import { usersService } from '@/server/modules/users/users.service';

// Dashboard user management: admins only.

export const GET = handleAdmin(async () => ok(await usersService.list()));

export const POST = handleAdmin(async (req) => {
  const input = validate(createUserSchema, await readJson(req));
  return created(await usersService.create(input));
});
