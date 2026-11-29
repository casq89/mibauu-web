import { z } from 'zod';
import { formOptionalBoolean } from '@/server/http/form-schemas';

// Multipart fields sent by the web dashboard (see utils/categories.ts). The image is a
// separate file field, handled by the service.

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, 'is required'),
  description: z.string().trim().default(''),
  enable: formOptionalBoolean.transform((value) => value ?? true),
});

/** Partial: only the fields sent are updated. */
export const updateCategorySchema = z
  .object({
    name: z.string().trim().min(1, 'cannot be empty'),
    description: z.string().trim(),
    enable: formOptionalBoolean,
  })
  .partial();

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
