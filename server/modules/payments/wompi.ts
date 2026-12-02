import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';
import { getEnv } from '@/server/config/env';
import { serviceUnavailable } from '@/server/http/errors';
import {
  wompiTransactionSchema,
  type WompiEvent,
  type WompiTransaction,
} from './payments.schemas';

// Wompi Web Checkout: the customer pays on Wompi's page (cards, PSE, Nequi, Bancolombia...),
// so this server never sees card data. The amount and reference travel in the checkout URL,
// protected by the integrity signature; the result arrives by webhook (signed event) and can
// also be asked to Wompi's API.

const SANDBOX_API_URL = 'https://sandbox.wompi.co/v1';
const PRODUCTION_API_URL = 'https://production.wompi.co/v1';
const REQUEST_TIMEOUT_MS = 10_000;

export const CURRENCY = 'COP';

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

/** Constant-time comparison of two hex digests. */
const sameDigest = (a: string, b: string) => {
  const left = Buffer.from(a.toLowerCase(), 'utf8');
  const right = Buffer.from(b.toLowerCase(), 'utf8');
  return left.length === right.length && timingSafeEqual(left, right);
};

/** `test` = Wompi sandbox (no real money), `prod` = real payments. */
export type WompiEnvironment = 'test' | 'prod';

/** The environment new payments are created in (`WOMPI_ENV`). */
export const activeWompiEnvironment = (): WompiEnvironment => getEnv().WOMPI_ENV;

/** Every Wompi key and secret starts with its environment; a mixed-up key must not be used. */
const KEY_PREFIXES: Record<WompiEnvironment, [string, string, string, string]> = {
  test: ['pub_test_', 'prv_test_', 'test_integrity_', 'test_events_'],
  prod: ['pub_prod_', 'prv_prod_', 'prod_integrity_', 'prod_events_'],
};

/**
 * Keys of one environment (the active one by default). Throws 503 when they are missing or
 * belong to the other environment (e.g. a sandbox key in a PROD variable): payments stop
 * instead of charging with the wrong account.
 */
export const getWompiConfig = (environment: WompiEnvironment = activeWompiEnvironment()) => {
  const env = getEnv();
  const keys =
    environment === 'prod'
      ? [env.PUB_PROD_KEY, env.PRV_PROD_KEY, env.INTEGRITY_PROD_KEY, env.EVENTS_PROD_KEY]
      : [env.PUB_TEST_KEY, env.PRV_TEST_KEY, env.INTEGRITY_TEST_KEY, env.EVENTS_TEST_KEY];
  const [publicKey, privateKey, integritySecret, eventsSecret] = keys;
  if (!publicKey || !privateKey || !integritySecret || !eventsSecret) {
    throw serviceUnavailable('Payments are not configured');
  }
  const prefixes = KEY_PREFIXES[environment];
  if (![publicKey, privateKey, integritySecret, eventsSecret].every((key, i) => key.startsWith(prefixes[i]))) {
    console.error(`[payments] the Wompi ${environment} keys do not belong to the ${environment} environment`);
    throw serviceUnavailable('Payments are not configured');
  }
  return {
    environment,
    publicKey,
    privateKey,
    integritySecret,
    eventsSecret,
    apiUrl: (env.WOMPI_API_URL ?? (environment === 'prod' ? PRODUCTION_API_URL : SANDBOX_API_URL)).replace(
      /\/$/,
      ''
    ),
    checkoutUrl: env.WOMPI_CHECKOUT_URL,
  };
};

/** Integrity signature: SHA-256 of reference + amount + currency + expiration + secret. */
export const integritySignature = (
  reference: string,
  amountInCents: number,
  expirationTime: string,
  secret: string
) => sha256(`${reference}${amountInCents}${CURRENCY}${expirationTime}${secret}`);

export type CheckoutLink = {
  reference: string;
  amountInCents: number;
  expiresAt: Date;
  /** null: no redirect (Wompi shows its own result page). */
  redirectUrl: string | null;
  email: string;
  fullName: string;
};

/** URL of Wompi's Web Checkout for one payment attempt (keys of the attempt's environment). */
export const buildCheckoutUrl = (link: CheckoutLink, environment: WompiEnvironment) => {
  const config = getWompiConfig(environment);
  const expirationTime = link.expiresAt.toISOString();
  const params = new URLSearchParams({
    'public-key': config.publicKey,
    currency: CURRENCY,
    'amount-in-cents': String(link.amountInCents),
    reference: link.reference,
    'signature:integrity': integritySignature(
      link.reference,
      link.amountInCents,
      expirationTime,
      config.integritySecret
    ),
    'expiration-time': expirationTime,
    'customer-data:email': link.email,
    'customer-data:full-name': link.fullName,
  });
  if (link.redirectUrl) params.set('redirect-url', link.redirectUrl);
  return `${config.checkoutUrl}?${params}`;
};

/** Value of `path` (e.g. `transaction.amount_in_cents`) inside the event's `data`. */
const valueAt = (data: unknown, path: string) =>
  path.split('.').reduce<unknown>((value, key) => {
    if (value && typeof value === 'object') return (value as Record<string, unknown>)[key];
    return undefined;
  }, data);

/** The environment an event says it comes from (`test` / `prod`); the active one if absent. */
export const eventEnvironment = (event: WompiEvent): WompiEnvironment =>
  event.environment === 'prod' ? 'prod' : event.environment === 'test' ? 'test' : activeWompiEnvironment();

/**
 * An event is genuine when its checksum is the SHA-256 of the values of the listed
 * properties, then the timestamp, then the events secret of its environment.
 */
export const isGenuineEvent = (event: WompiEvent, environment: WompiEnvironment) => {
  const { eventsSecret } = getWompiConfig(environment);
  const values = event.signature.properties.map((path) => valueAt(event.data, path));
  if (values.some((value) => value === undefined || value === null)) return false;
  const expected = sha256(`${values.join('')}${event.timestamp}${eventsSecret}`);
  return sameDigest(expected, event.signature.checksum);
};

const request = async (path: string, auth: boolean, environment: WompiEnvironment) => {
  const config = getWompiConfig(environment);
  const response = await fetch(`${config.apiUrl}${path}`, {
    headers: auth ? { Authorization: `Bearer ${config.privateKey}` } : undefined,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    cache: 'no-store',
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Wompi answered ${response.status} to GET ${path}`);
  return (await response.json()) as { data?: unknown };
};

const parseTransactions = (values: unknown[]) =>
  values.flatMap((value) => {
    const result = wompiTransactionSchema.safeParse(value);
    return result.success ? [result.data] : [];
  });

/** One transaction by its Wompi id, or null if Wompi does not know it. */
export const fetchTransaction = async (
  id: string,
  environment: WompiEnvironment
): Promise<WompiTransaction | null> => {
  const body = await request(`/transactions/${encodeURIComponent(id)}`, false, environment);
  return body ? (parseTransactions([body.data])[0] ?? null) : null;
};

/** Every transaction made with a reference (a customer may retry inside the checkout). */
export const fetchTransactionsByReference = async (reference: string, environment: WompiEnvironment) => {
  const body = await request(
    `/transactions?reference=${encodeURIComponent(reference)}`,
    true,
    environment
  );
  return Array.isArray(body?.data) ? parseTransactions(body.data) : [];
};
