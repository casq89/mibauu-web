import { handle } from '@/server/http/handler';
import { parseId } from '@/server/http/params';
import { ok } from '@/server/http/responses';
import { readJson, validate } from '@/server/http/validation';
import { petDeviceQuerySchema, petInputSchema } from '@/server/modules/pets/pets.schemas';
import { petsService } from '@/server/modules/pets/pets.service';

type Params = { id: string };

/** Replaces every field; `device_id` must be the owner's (404 otherwise). */
export const PUT = handle<Params>(async (req, { params }) => {
  const id = parseId((await params).id, 'pet');
  const input = validate(petInputSchema, await readJson(req));
  return ok(await petsService.update(id, input));
});

/** `?device_id=` must be the owner's (404 otherwise). */
export const DELETE = handle<Params>(async (req, { params }) => {
  const id = parseId((await params).id, 'pet');
  const { device_id } = validate(petDeviceQuerySchema, {
    device_id: req.nextUrl.searchParams.get('device_id') ?? '',
  });
  return ok(await petsService.remove(id, device_id));
});
