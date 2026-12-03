import { createHash } from 'node:crypto';
import { importJWK, SignJWT } from 'jose';
import { expect, inject } from 'vitest';
import { ADMIN, FAKE_FIREBASE, FAKE_WOMPI, FAKE_WOMPI_PORT } from './fixtures';

export const baseUrl = inject('apiBaseUrl');

const firebasePrivateJwk = inject('firebasePrivateJwk');

type RequestOptions = {
  method?: string;
  token?: string;
  json?: unknown;
  form?: FormData;
};

export type ApiResponse<T = unknown> = {
  status: number;
  headers: Headers;
  body: T;
};

/** Sends a request to the test server and parses the JSON body (if any). */
// Bodies default to `any` so tests can assert on response fields without casting.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const api = async <T = any>(
  path: string,
  { method = 'GET', token, json, form }: RequestOptions = {}
): Promise<ApiResponse<T>> => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: form ?? (json !== undefined ? JSON.stringify(json) : undefined),
  });

  const text = await response.text();
  let body: unknown = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    // non-JSON body (e.g. images)
  }
  return { status: response.status, headers: response.headers, body: body as T };
};

/** Logs in and returns the access token. */
export const login = async (credentials: { email: string; password: string }) => {
  const { status, body } = await api('/api/auth/login', { method: 'POST', json: credentials });
  expect(status).toBe(200);
  return body.token as string;
};

let cachedToken: string | undefined;

export const getToken = async () => {
  if (!cachedToken) {
    const { status, body } = await api('/api/auth/login', { method: 'POST', json: ADMIN });
    expect(status).toBe(200);
    cachedToken = body.token as string;
  }
  return cachedToken;
};

// Smallest valid PNG (1x1 transparent pixel).
const PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
);

export const pngFile = (name = 'pixel.png') =>
  new File([PNG_BYTES], name, { type: 'image/png' });

/** Builds multipart form data the same way the web dashboard does. */
export const buildForm = (
  fields: Record<string, string | number | boolean>,
  image?: File | string
) => {
  const form = new FormData();
  if (image !== undefined) form.append('image', image);
  for (const [key, value] of Object.entries(fields)) form.append(key, String(value));
  return form;
};

// --- Payments (Wompi) -------------------------------------------------------------------

/** What POST /api/mobile/orders answers (the fields the payment tests use). */
export type PlacedOrder = {
  id: number;
  status: string;
  total: number;
  access_token: string;
  payment: { reference: string; status: string; checkout_url: string | null; expires_at: string };
};

export type FakeTransaction = {
  id: string;
  reference: string;
  amount_in_cents: number;
  currency: string;
  status: 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR';
  payment_method_type: string;
  status_message: string | null;
  created_at: string;
};

let transactionCount = 0;

/** A Wompi transaction for the order's current payment attempt. */
export const transactionFor = (
  order: Pick<PlacedOrder, 'total' | 'payment'>,
  status: FakeTransaction['status'],
  overrides: Partial<FakeTransaction> = {}
): FakeTransaction => ({
  id: `test-tx-${Date.now()}-${++transactionCount}`,
  reference: order.payment.reference,
  amount_in_cents: Math.round(order.total * 100),
  currency: 'COP',
  status,
  payment_method_type: 'CARD',
  status_message: null,
  created_at: new Date().toISOString(),
  ...overrides,
});

/** Sends a signed `transaction.updated` event, as Wompi does. */
export const sendWompiEvent = (
  transaction: FakeTransaction,
  { secret = FAKE_WOMPI.eventsSecret, tamper }: { secret?: string; tamper?: (event: Record<string, unknown>) => void } = {}
) => {
  const properties = ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'];
  const timestamp = Math.floor(Date.now() / 1000);
  const checksum = createHash('sha256')
    .update(`${transaction.id}${transaction.status}${transaction.amount_in_cents}${timestamp}${secret}`)
    .digest('hex');
  const event: Record<string, unknown> = {
    event: 'transaction.updated',
    data: { transaction },
    environment: 'test',
    signature: { properties, checksum },
    timestamp,
    sent_at: new Date().toISOString(),
  };
  tamper?.(event);
  return api('/api/webhooks/wompi', { method: 'POST', json: event });
};

/** Makes the fake Wompi API know a transaction (as if the customer had paid in the checkout). */
export const registerTransaction = async (transaction: FakeTransaction) => {
  const response = await fetch(`http://localhost:${FAKE_WOMPI_PORT}/__test/transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(transaction),
  });
  expect(response.status).toBe(201);
};

/** Approves the order's payment through the webhook: the order becomes `pending`. */
export const payOrder = async (order: PlacedOrder) => {
  const response = await sendWompiEvent(transactionFor(order, 'APPROVED'));
  expect(response.status).toBe(200);
};

/** Request with the order's token, as the app sends it. */
export const withOrderToken = (path: string, token: string, method = 'GET') =>
  fetch(`${baseUrl}${path}`, { method, headers: { 'X-Order-Token': token } }).then(async (response) => ({
    status: response.status,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    body: (await response.json()) as any,
  }));

/** Every protected endpoint must reject requests without a valid token. */
export const expectUnauthorized = async (path: string, method = 'GET') => {
  const missing = await api(path, { method });
  expect(missing.status).toBe(401);
  expect(missing.body).toEqual({ error: expect.any(String) });

  const invalid = await api(path, { method, token: 'not-a-real-token' });
  expect(invalid.status).toBe(401);
};

type FirebaseTokenOptions = {
  uid?: string;
  /** Anonymous by default (the app's first session); with `email` it is an account. */
  email?: string;
  name?: string;
  provider?: string;
  projectId?: string;
  /** Seconds from now; negative = already expired. */
  expiresIn?: number;
  /** Sign with a key the server does not know. */
  signWith?: CryptoKey;
};

/** A Firebase ID token the way Google issues them, signed with the test key (or `signWith`). */
export const firebaseToken = async ({
  uid = 'uid-anonymous',
  email,
  name,
  provider,
  projectId = FAKE_FIREBASE.projectId,
  expiresIn = 3600,
  signWith,
}: FirebaseTokenOptions = {}) => {
  const key = signWith ?? (await importJWK(firebasePrivateJwk, 'RS256'));
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({
    ...(email ? { email, email_verified: true } : {}),
    ...(name ? { name } : {}),
    auth_time: now - 10,
    firebase: {
      identities: email ? { email: [email] } : {},
      sign_in_provider: provider ?? (email ? 'password' : 'anonymous'),
    },
  })
    .setProtectedHeader({ alg: 'RS256', kid: FAKE_FIREBASE.keyId })
    .setIssuer(`https://securetoken.google.com/${projectId}`)
    .setAudience(projectId)
    .setSubject(uid)
    .setIssuedAt(now - 10)
    .setExpirationTime(now + expiresIn)
    .sign(key);
};
