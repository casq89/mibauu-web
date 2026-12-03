import { handle, handleOptionalCustomer } from '@/server/http/handler';
import { created, ok } from '@/server/http/responses';
import { readJson, validate } from '@/server/http/validation';
import { petDeviceQuerySchema, petInputSchema } from '@/server/modules/pets/pets.schemas';
import { petsService } from '@/server/modules/pets/pets.service';

/** The pets of one device (`?device_id=`), in the order they were added. */
export const GET = handle(async (req) => {
  const { device_id } = validate(petDeviceQuerySchema, {
    device_id: req.nextUrl.searchParams.get('device_id') ?? '',
  });
  return ok(await petsService.listForDevice(device_id));
});

/** Adds a pet to the device (at most 20 per device: 409). */
export const POST = handleOptionalCustomer(async (req, { customer }) => {
  const input = validate(petInputSchema, await readJson(req));
  return created(await petsService.create({ ...input, customer_id: customer?.id }));
});
