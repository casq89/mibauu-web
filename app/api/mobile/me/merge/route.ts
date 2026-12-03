import { handleCustomer } from '@/server/http/handler';
import { ok } from '@/server/http/responses';
import { readJson, validate } from '@/server/http/validation';
import { mergeCustomerSchema } from '@/server/modules/customers/customers.schemas';
import { customersService } from '@/server/modules/customers/customers.service';

/**
 * Called by the app right after the customer signs into an existing account: moves what their
 * guest session had created (orders, pets, consents, opinions, contact messages) into it.
 * `previous_token` is the guest session's Firebase token from before signing in.
 */
export const POST = handleCustomer(async (req, { customer }) => {
  const { previous_token } = validate(mergeCustomerSchema, await readJson(req));
  return ok([{ moved: await customersService.mergeGuestInto(customer, previous_token) }]);
});
