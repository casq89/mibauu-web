import { z } from 'zod';

const consentOptionSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  description: z.string(),
  enable: z.boolean(),
});

export const upsertConsentSchema = z.object({
  device_id: z.string().trim().min(1, 'is required'),
  consent_options: z.array(consentOptionSchema),
});

export type UpsertConsentInput = z.infer<typeof upsertConsentSchema>;
