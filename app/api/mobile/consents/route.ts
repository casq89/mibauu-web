import { handleOptionalCustomer } from '@/server/http/handler';
import { created } from '@/server/http/responses';
import { readJson, validate } from '@/server/http/validation';
import { upsertConsentSchema } from '@/server/modules/consents/consents.schemas';
import { consentsService } from '@/server/modules/consents/consents.service';

/** Creates or replaces the consents of a device (upsert by `device_id`). */
export const POST = handleOptionalCustomer(async (req, { customer }) => {
  const input = validate(upsertConsentSchema, await readJson(req));
  return created(await consentsService.upsert({ ...input, customer_id: customer?.id }));
});
