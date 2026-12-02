import 'server-only';
import { z } from 'zod';

/** Unset and empty (`KEY=` in a .env file) are the same: not configured. */
const optionalSecret = z
  .string()
  .optional()
  .transform((value) => value || undefined);

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('8h'),
  // Public base URL of this app; used to build absolute image URLs (the mobile app needs them)
  // and the URL Wompi sends the customer back to after paying.
  APP_URL: z.string().url().default('http://localhost:3000'),
  UPLOADS_DIR: z.string().default('./storage/uploads'),

  // Wompi (payments). Without the four keys, POST /api/mobile/orders answers 503.
  // A `pub_test_...` public key uses the sandbox API; `pub_prod_...`, production.
  PUB_TEST_KEY: optionalSecret,
  PRV_TEST_KEY: optionalSecret,
  INTEGRITY_TEST_KEY: optionalSecret,
  EVENTS_TEST_KEY: optionalSecret,
  /** Overrides the API base URL derived from the public key (the tests use a fake server). */
  WOMPI_API_URL: optionalSecret.pipe(z.string().url().optional()),
  WOMPI_CHECKOUT_URL: z.string().url().default('https://checkout.wompi.co/p/'),
  /**
   * Public http(s) base URL of this server for Wompi's `redirect-url`, when APP_URL is not
   * public (local development: a tunnel such as `cloudflared tunnel --url localhost:3000`).
   */
  PAYMENT_REDIRECT_BASE_URL: optionalSecret.pipe(z.string().url().optional()),
  /** How long an unpaid order keeps its stock (and its checkout link stays valid). */
  PAYMENT_TTL_MINUTES: z.coerce.number().int().min(5).max(24 * 60).default(30),
  /** How often unpaid orders are checked for expiry. */
  PAYMENT_SWEEP_INTERVAL_SECONDS: z.coerce.number().int().min(1).max(3600).default(60),
  /** Deep link of the mobile app that opens the payment result. */
  MOBILE_PAYMENT_RETURN_URL: z.string().min(1).default('mibauu://checkout/result'),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | undefined;

/**
 * Validated server environment. Read lazily so `next build` does not require runtime secrets.
 */
export const getEnv = (): Env => {
  if (cachedEnv) return cachedEnv;

  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid server environment: ${details}`);
  }

  cachedEnv = result.data;
  return cachedEnv;
};
