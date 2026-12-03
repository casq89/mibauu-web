import { handleOptionalCustomer } from '@/server/http/handler';
import { created } from '@/server/http/responses';
import { readJson, validate } from '@/server/http/validation';
import { createContactMessageSchema } from '@/server/modules/contact/contact.schemas';
import { contactService } from '@/server/modules/contact/contact.service';

/** Contact form of the app: emails the message to the store's inbox (fixed recipient). */
export const POST = handleOptionalCustomer(async (req, { customer }) => {
  const input = validate(createContactMessageSchema, await readJson(req));
  return created(await contactService.create({ ...input, customer_id: customer?.id }));
});
