import 'server-only';
import type { NextRequest } from 'next/server';
import { DatabaseError } from 'pg';
import { verifyFirebaseToken } from '@/server/auth/firebase';
import { resolveSession, type CurrentUser } from '@/server/auth/session';
import { customersService, type CurrentCustomer } from '@/server/modules/customers/customers.service';
import { forbidden, HttpError, serviceUnavailable, unauthorized } from './errors';
import { fail } from './responses';

type RouteParams = Record<string, string>;

export type RouteContext<P extends RouteParams = RouteParams> = {
  params: Promise<P>;
};

type Handler<P extends RouteParams> = (
  req: NextRequest,
  ctx: RouteContext<P>
) => Promise<Response>;

type AuthedHandler<P extends RouteParams> = (
  req: NextRequest,
  ctx: RouteContext<P> & { user: CurrentUser }
) => Promise<Response>;

// Postgres error codes that are caused by client input, not by the server.
const PG_CLIENT_ERRORS: Record<string, { status: number; message: string }> = {
  '23503': { status: 400, message: 'Referenced record does not exist' },
  '23505': { status: 409, message: 'Record already exists' },
  '23514': { status: 400, message: 'Value violates a constraint' },
  '22P02': { status: 400, message: 'Invalid value format' },
};

const toErrorResponse = (error: unknown) => {
  if (error instanceof HttpError) return fail(error.message, error.status);

  if (error instanceof DatabaseError && error.code) {
    const mapped = PG_CLIENT_ERRORS[error.code];
    if (mapped) return fail(mapped.message, mapped.status);
  }

  console.error('[api] unhandled error', error);
  return fail('Internal server error', 500);
};

/** Wraps a route handler so every thrown error becomes a `{ error }` JSON response. */
export const handle =
  <P extends RouteParams = RouteParams>(handler: Handler<P>) =>
  async (req: NextRequest, ctx: RouteContext<P>) => {
    try {
      return await handler(req, ctx);
    } catch (error) {
      return toErrorResponse(error);
    }
  };

const getBearerToken = (req: NextRequest) => {
  const header = req.headers.get('authorization') ?? '';
  const [scheme, token] = header.split(' ');
  return scheme?.toLowerCase() === 'bearer' && token ? token : null;
};

/**
 * Same as `handle`, but requires a valid access token of an enabled user (any role).
 * The user is loaded from the database on every request (see `resolveSession`).
 */
export const handleAuthed = <P extends RouteParams = RouteParams>(
  handler: AuthedHandler<P>
) =>
  handle<P>(async (req, ctx) => {
    const token = getBearerToken(req);
    if (!token) throw unauthorized('Missing access token');

    const user = await resolveSession(token);
    if (!user) throw unauthorized('Invalid or expired access token');

    return handler(req, { ...ctx, user });
  });

/** Same as `handleAuthed`, but only for users with the `admin` role (403 otherwise). */
export const handleAdmin = <P extends RouteParams = RouteParams>(handler: AuthedHandler<P>) =>
  handleAuthed<P>(async (req, ctx) => {
    if (ctx.user.role !== 'admin') throw forbidden('Only administrators can do this');
    return handler(req, ctx);
  });

type CustomerHandler<P extends RouteParams> = (
  req: NextRequest,
  ctx: RouteContext<P> & { customer: CurrentCustomer }
) => Promise<Response>;

type OptionalCustomerHandler<P extends RouteParams> = (
  req: NextRequest,
  ctx: RouteContext<P> & { customer: CurrentCustomer | null }
) => Promise<Response>;

/**
 * The customer behind a Firebase ID token (`Authorization: Bearer`), or null when the request has
 * none. A token that is sent but bad is a 401 (the app then asks Firebase for a fresh one). If
 * Google's keys cannot be fetched: 503 when the customer is required, a guest otherwise.
 */
const customerFromRequest = async (req: NextRequest, required: boolean) => {
  const token = getBearerToken(req);
  if (!token) {
    if (required) throw unauthorized('Missing access token');
    return null;
  }

  const result = await verifyFirebaseToken(token);
  if (!result.ok) {
    if (result.reason === 'invalid') throw unauthorized('Invalid or expired access token');
    if (required) throw serviceUnavailable('Authentication is unavailable');
    return null;
  }

  try {
    return await customersService.resolve(result.claims);
  } catch (error) {
    // Public endpoints must not go down because the customer could not be loaded (for example
    // new code running a moment before its migration): they keep working as for a guest.
    if (required) throw error;
    console.error('[auth] could not load the customer, continuing as a guest', error);
    return null;
  }
};

/** Same as `handle`, but requires a signed-in customer (Firebase token): `ctx.customer`. */
export const handleCustomer = <P extends RouteParams = RouteParams>(handler: CustomerHandler<P>) =>
  handle<P>(async (req, ctx) =>
    handler(req, { ...ctx, customer: (await customerFromRequest(req, true))! })
  );

/**
 * Public endpoint that links what it stores to the customer when the request carries a token
 * (`ctx.customer`), and keeps working for guests and older app versions (`null`).
 */
export const handleOptionalCustomer = <P extends RouteParams = RouteParams>(
  handler: OptionalCustomerHandler<P>
) =>
  handle<P>(async (req, ctx) =>
    handler(req, { ...ctx, customer: await customerFromRequest(req, false) })
  );
