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

/** Wompi settings; throws 503 when the keys are missing (payments cannot work). */
export const getWompiConfig = () => {
  const env = getEnv();
  const { PUB_TEST_KEY, PRV_TEST_KEY, INTEGRITY_TEST_KEY, EVENTS_TEST_KEY } = env;
  if (!PUB_TEST_KEY || !PRV_TEST_KEY || !INTEGRITY_TEST_KEY || !EVENTS_TEST_KEY) {
    throw serviceUnavailable('Payments are not configured');
  }
  const sandbox = PUB_TEST_KEY.startsWith('pub_test_');
  return {
    publicKey: PUB_TEST_KEY,
    privateKey: PRV_TEST_KEY,
    integritySecret: INTEGRITY_TEST_KEY,
    eventsSecret: EVENTS_TEST_KEY,
    apiUrl: (env.WOMPI_API_URL ?? (sandbox ? SANDBOX_API_URL : PRODUCTION_API_URL)).replace(/\/$/, ''),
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

/** URL of Wompi's Web Checkout for one payment attempt. */
export const buildCheckoutUrl = (link: CheckoutLink) => {
  const config = getWompiConfig();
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

/**
 * An event is genuine when its checksum is the SHA-256 of the values of the listed
 * properties, then the timestamp, then the events secret.
 */
export const isGenuineEvent = (event: WompiEvent) => {
  const { eventsSecret } = getWompiConfig();
  const values = event.signature.properties.map((path) => valueAt(event.data, path));
  if (values.some((value) => value === undefined || value === null)) return false;
  const expected = sha256(`${values.join('')}${event.timestamp}${eventsSecret}`);
  return sameDigest(expected, event.signature.checksum);
};

const request = async (path: string, auth: boolean) => {
  const config = getWompiConfig();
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
export const fetchTransaction = async (id: string): Promise<WompiTransaction | null> => {
  const body = await request(`/transactions/${encodeURIComponent(id)}`, false);
  return body ? (parseTransactions([body.data])[0] ?? null) : null;
};

/** Every transaction made with a reference (a customer may retry inside the checkout). */
export const fetchTransactionsByReference = async (reference: string) => {
  const body = await request(`/transactions?reference=${encodeURIComponent(reference)}`, true);
  return Array.isArray(body?.data) ? parseTransactions(body.data) : [];
};
