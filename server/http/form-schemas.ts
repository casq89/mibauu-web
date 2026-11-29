import { z } from 'zod';

// Form fields arrive as strings; these helpers convert them to typed values.

/** "true" -> true, anything else -> false (same rule the legacy backend used). */
export const formBoolean = z
  .string()
  .optional()
  .transform((value) => value === 'true');

export const formNumber = z.coerce.number().nonnegative();

export const formInteger = z.coerce.number().int().nonnegative();

/** Empty string or missing -> null, otherwise a positive integer. */
export const formNullableId = z.preprocess(
  (value) => (value === '' || value === undefined ? null : value),
  z.coerce.number().int().positive().nullable()
);

/** Empty string or missing -> undefined (field not updated), otherwise a positive integer. */
export const formOptionalPositiveInteger = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.coerce.number().int().positive().optional()
);

/** Strict "true" / "false"; missing -> undefined (for partial updates and defaults). */
export const formOptionalBoolean = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional();
