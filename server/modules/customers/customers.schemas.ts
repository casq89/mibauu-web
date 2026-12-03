import { z } from 'zod';

/**
 * What a creating endpoint stores besides the validated body: the customer of the request's
 * Firebase token, if it has one. It never comes from the body (validation drops unknown keys).
 */
export type WithCustomer<T> = T & { customer_id?: number | null };

/** Body of POST /api/mobile/me/merge: the token the customer had as a guest, before signing in. */
export const mergeCustomerSchema = z.object({
  previous_token: z.string().min(1, 'is required'),
});

/** Body of PUT /api/mobile/me. */
export const updateCustomerSchema = z.object({
  display_name: z.string().trim().min(1, 'is required').max(100, 'must be at most 100 characters'),
});
