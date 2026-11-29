import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('must be a valid email'),
  password: z.string().min(1, 'is required'),
});

export type LoginInput = z.infer<typeof loginSchema>;
