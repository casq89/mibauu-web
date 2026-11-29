import { z } from 'zod';
import { formBoolean, formNumber } from '@/server/http/form-schemas';

// Multipart fields sent by the web dashboard (see utils/offers.ts).
export const offerSchema = z.object({
  name: z.string().trim().min(1, 'is required'),
  description: z.string().trim().default(''),
  price: formNumber,
  enable: formBoolean,
});

export type OfferInput = z.infer<typeof offerSchema>;
