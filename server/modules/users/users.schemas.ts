import { z } from 'zod';

const email = z.string().trim().toLowerCase().max(254).email('must be a valid email');
const name = z.string().trim().max(100, 'must be at most 100 characters');
const password = z
  .string()
  .min(8, 'must be at least 8 characters')
  .max(128, 'must be at most 128 characters');

export const createUserSchema = z.object({
  email,
  name: name.default(''),
  password,
  enable: z.boolean().default(true),
});

export const updateUserSchema = z
  .object({
    email,
    name,
    // Empty string = keep the current password (the dashboard sends '' when untouched).
    password: z.preprocess((value) => (value === '' ? undefined : value), password.optional()),
    enable: z.boolean(),
  })
  .partial()
  .refine(
    (value) => Object.values(value).some((field) => field !== undefined),
    'At least one field is required'
  );

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
