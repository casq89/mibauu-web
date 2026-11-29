import { z } from 'zod';
import {
  formBoolean,
  formInteger,
  formNullableId,
  formNumber,
  formOptionalPositiveInteger,
} from '@/server/http/form-schemas';

// Multipart fields sent by the web dashboard (see utils/products.ts).
const productFields = {
  name: z.string().trim().min(1, 'is required'),
  description: z.string().trim().default(''),
  price: formNumber,
  stock: formInteger,
  category_id: formNullableId,
  promotion: formBoolean,
  /** Discount percentage (0-100), applied when `promotion` is true. */
  disccount: formNumber.max(100, 'must be at most 100').default(0),
  enable: formBoolean,
};

/** `code` is ignored on create: it comes from the `product_code` sequence. */
export const createProductSchema = z.object(productFields);

export const updateProductSchema = z.object({
  ...productFields,
  code: formOptionalPositiveInteger,
});

export const mobileProductsQuerySchema = z.object({
  promotion: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => (value === undefined ? undefined : value === 'true')),
  category_id: z.coerce.number().int().positive().optional(),
});

export const decrementStockSchema = z.object({
  stock: z.number().int().positive('must be a positive integer'),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type MobileProductsQuery = z.infer<typeof mobileProductsQuerySchema>;
