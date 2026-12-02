import { z } from 'zod';

/**
 * awaiting_payment -> pending (paid) -> confirmed -> shipped -> delivered; `delivered` and
 * `cancelled` are final. Only payments move an order out of `awaiting_payment`.
 */
export const ORDER_STATUSES = [
  'awaiting_payment',
  'pending',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const FINAL_STATUSES: readonly OrderStatus[] = ['delivered', 'cancelled'];

/** Statuses that count as a sale (metrics): paid and not cancelled. */
export const UNSOLD_STATUSES: readonly OrderStatus[] = ['awaiting_payment', 'cancelled'];

const text = (max: number) =>
  z.string().trim().max(max, `must be at most ${max} characters`);
const requiredText = (max: number) => text(max).min(1, 'is required');

export const MAX_ORDER_ITEMS = 50;

/** Body of POST /api/mobile/orders (JSON, sent by the mobile app). */
export const createOrderSchema = z.object({
  device_id: requiredText(100),
  first_name: requiredText(100),
  last_name: text(100).default(''),
  email: z.string().trim().toLowerCase().max(254).email('must be a valid email'),
  phone: text(30).min(5, 'must be at least 5 characters'),
  address: requiredText(200),
  city: requiredText(100),
  notes: text(500).default(''),
  items: z
    .array(
      z.object({
        product_id: z.number().int().positive(),
        quantity: z.number().int().min(1, 'must be at least 1').max(999),
      })
    )
    .min(1, 'must have at least one product')
    .max(MAX_ORDER_ITEMS, `must have at most ${MAX_ORDER_ITEMS} products`),
});

/** Body of PUT /api/orders/:id (dashboard). `awaiting_payment` is set only by the system. */
export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES).refine((status) => status !== 'awaiting_payment', {
    message: 'cannot be set by hand',
  }),
});

/** Query of GET /api/mobile/orders/events: same rule as `device_id` when placing an order. */
export const deviceIdQuerySchema = z.object({
  device_id: requiredText(100),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
