import { z } from 'zod';

/**
 * What a creating endpoint stores besides the validated body: the customer of the request's
 * Firebase token, if it has one. It never comes from the body (validation drops unknown keys).
 */
export type WithCustomer<T> = T & { customer_id?: number | null };

/** Body of PUT /api/mobile/me. */
export const updateCustomerSchema = z.object({
  display_name: z.string().trim().min(1, 'is required').max(100, 'must be at most 100 characters'),
});
