import { z } from 'zod';
import { badRequest } from './errors';

const idSchema = z.coerce.number().int().positive();

/** Parses a numeric path id (e.g. `/api/products/12`). */
export const parseId = (value: string | undefined, resource: string) => {
  const result = idSchema.safeParse(value);
  if (!result.success) throw badRequest(`Invalid ${resource} id`);
  return result.data;
};
