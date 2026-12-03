import { handleCustomer } from '@/server/http/handler';
import { ok } from '@/server/http/responses';
import { readJson, validate } from '@/server/http/validation';
import { updateCustomerSchema } from '@/server/modules/customers/customers.schemas';
import { customersService } from '@/server/modules/customers/customers.service';

const view = ({ id, email, display_name, is_anonymous, created_at }: {
  id: number;
  email: string | null;
  display_name: string;
  is_anonymous: boolean;
  created_at: Date;
}) => [{ id, email, display_name, is_anonymous, created_at }];

/** The signed-in customer (Firebase token): anonymous at first, an account after they sign up. */
export const GET = handleCustomer(async (_req, { customer }) => ok(view(customer)));

/** Changes the customer's display name. */
export const PUT = handleCustomer(async (req, { customer }) => {
  const { display_name } = validate(updateCustomerSchema, await readJson(req));
  return ok(view(await customersService.updateName(customer.id, display_name)));
});
