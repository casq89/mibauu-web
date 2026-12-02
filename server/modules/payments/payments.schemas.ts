import { z } from 'zod';

/** Statuses of a Wompi transaction. */
export const TRANSACTION_STATUSES = ['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR'] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

/** Statuses of a payment attempt: the transaction's, plus before (CREATED) and abandoned (EXPIRED). */
export type PaymentStatus = 'CREATED' | TransactionStatus | 'EXPIRED';

/** A transaction that ended (it never changes again, except APPROVED -> VOIDED). */
export const FINAL_TRANSACTION_STATUSES: readonly PaymentStatus[] = [
  'APPROVED',
  'DECLINED',
  'VOIDED',
  'ERROR',
];

/** The fields of a Wompi transaction this server uses. */
export const wompiTransactionSchema = z.object({
  id: z.string().min(1),
  reference: z.string().min(1),
  amount_in_cents: z.number().int(),
  currency: z.string(),
  status: z.enum(TRANSACTION_STATUSES),
  status_message: z.string().nullish(),
  payment_method_type: z.string().nullish(),
  created_at: z.string().optional(),
});
export type WompiTransaction = z.infer<typeof wompiTransactionSchema>;

/** Body of a Wompi event (POST /api/webhooks/wompi). */
export const wompiEventSchema = z.object({
  event: z.string(),
  data: z.record(z.string(), z.unknown()),
  signature: z.object({
    properties: z.array(z.string()).min(1),
    checksum: z.string().min(1),
  }),
  timestamp: z.number(),
  environment: z.string().optional(),
});
export type WompiEvent = z.infer<typeof wompiEventSchema>;

/** Query of GET /api/mobile/payments/return: Wompi adds the transaction `id`. */
export const paymentReturnQuerySchema = z.object({
  order_id: z.coerce.number().int().positive(),
  id: z.string().min(1).max(100).optional(),
});
