import { expect, inject } from 'vitest';
import { ADMIN } from './fixtures';

export const baseUrl = inject('apiBaseUrl');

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

/** Every protected endpoint must reject requests without a valid token. */
export const expectUnauthorized = async (path: string, method = 'GET') => {
  const missing = await api(path, { method });
  expect(missing.status).toBe(401);
  expect(missing.body).toEqual({ error: expect.any(String) });

  const invalid = await api(path, { method, token: 'not-a-real-token' });
  expect(invalid.status).toBe(401);
};
