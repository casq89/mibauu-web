import 'server-only';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { getEnv } from '@/server/config/env';
import { withTransaction, type Queryable } from '@/server/db/pool';
import { badRequest, conflict, notFound, serviceUnavailable } from '@/server/http/errors';
import { notifyOrderChange } from '@/server/modules/orders/orders.events';
import {
  ordersRepository,
  type OrderPaymentRow,
  type OrderRow,
} from '@/server/modules/orders/orders.repository';
import { paymentsRepository } from './payments.repository';
import {
  FINAL_TRANSACTION_STATUSES,
  wompiEventSchema,
  wompiTransactionSchema,
  type WompiTransaction,
} from './payments.schemas';
import {
  activeWompiEnvironment,
  buildCheckoutUrl,
  eventEnvironment,
  fetchTransaction,
  fetchTransactionsByReference,
  getWompiConfig,
  isGenuineEvent,
  type WompiEnvironment,
} from './wompi';

// Rules:
// - An order is placed as `awaiting_payment` with its first payment attempt (a Wompi checkout
//   link, valid PAYMENT_TTL_MINUTES). Its stock is reserved meanwhile.
// - An APPROVED transaction moves the order to `pending` (paid; staff take it from there).
// - A declined payment does not cancel the order: the customer can retry (a new attempt) until
//   the last link expires. Then, after a short grace period, the sweeper asks Wompi once more
//   and, if nothing was paid or is in progress, cancels the order and gives the stock back.
// - The result is learnt from Wompi (signed webhook or its API), never from the app.
// - A payment approved after its order was cancelled is recorded and logged: it must be
//   refunded from Wompi's dashboard (the dashboard shows it).

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

/** A transaction started just before the link expired can still finish. */
const EXPIRY_GRACE_MS = 2 * 60_000;
/** A retry reuses the current link if it still has at least this long. */
const MIN_LINK_LIFETIME_MS = 2 * 60_000;
/**
 * GET /api/mobile/orders/:id asks Wompi at most this often per order. Short: without a
 * redirect (local development) the app learns the result this way when the browser closes.
 */
const RECONCILE_EVERY_MS = 2_000;
const SWEEP_BATCH = 20;

// --- Access token -------------------------------------------------------------------------

/** Random token returned once to the app that places the order; only its hash is stored. */
export const newAccessToken = () => {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: sha256(token) };
};

/** 404 (same as an unknown order) unless `token` is the order's token. */
const authorize = async (orderId: number, token: string | null) => {
  const hash = await ordersRepository.findTokenHash(orderId);
  const given = Buffer.from(sha256(token ?? ''), 'utf8');
  const valid = hash !== null && token && timingSafeEqual(given, Buffer.from(hash, 'utf8'));
  if (!valid) throw notFound('Order not found');
};

// --- Attempts and links -------------------------------------------------------------------

const newReference = (orderId: number) => `MB-${orderId}-${randomBytes(4).toString('hex')}`;

const linkExpiry = () => new Date(Date.now() + getEnv().PAYMENT_TTL_MINUTES * 60_000);

/** localhost, private networks (10/8, 172.16/12, 192.168/16) and `.local` names. */
const isPrivateHost = (hostname: string) =>
  hostname === 'localhost' ||
  hostname.endsWith('.local') ||
  /^127\./.test(hostname) ||
  /^10\./.test(hostname) ||
  /^192\.168\./.test(hostname) ||
  /^172\.(1[6-9]|2\d|3[01])\./.test(hostname);

const appDeepLink = (orderId: number) => {
  const target = new URL(getEnv().MOBILE_PAYMENT_RETURN_URL);
  target.searchParams.set('order_id', String(orderId));
  return target.toString();
};

/**
 * Wompi's `redirect-url`: this server's return route, which checks the transaction and
 * redirects to the app's deep link. Wompi only accepts a public http(s) URL there: its firewall
 * answers 403 to localhost or a private IP, and a custom scheme (`mibauu://`) fails with
 * "redirectUrl: url inválida". So it uses PAYMENT_REDIRECT_BASE_URL (e.g. a tunnel in local
 * development) or APP_URL, and none when that is private: then Wompi shows its own result
 * page, the customer closes the browser and the app asks for the order (which asks Wompi).
 */
const returnUrl = (orderId: number) => {
  const env = getEnv();
  const base = (env.PAYMENT_REDIRECT_BASE_URL ?? env.APP_URL).replace(/\/$/, '');
  if (isPrivateHost(new URL(base).hostname)) return null;
  return `${base}/api/mobile/payments/return?order_id=${orderId}`;
};

/** Creates a payment attempt (checkout link) for an order, inside its transaction. */
export const createAttempt = (tx: Queryable, order: { id: number; total: number }) => {
  const amountInCents = Math.round(order.total * 100);
  if (amountInCents <= 0) throw badRequest('The order total must be greater than zero');
  return paymentsRepository.insert(tx, {
    order_id: order.id,
    environment: activeWompiEnvironment(),
    reference: newReference(order.id),
    amount_in_cents: amountInCents,
    expires_at: linkExpiry(),
  });
};

// A link of the other environment (made before WOMPI_ENV changed) is never offered again: the
// app then asks for a new attempt, made in the active environment.
const canPayWith = (order: OrderRow, attempt: OrderPaymentRow) =>
  order.status === 'awaiting_payment' &&
  attempt.environment === activeWompiEnvironment() &&
  attempt.status === 'CREATED' &&
  new Date(attempt.expires_at).getTime() > Date.now();

/** What the app sees: the order with its latest attempt (and its link while it can be used). */
export const toCustomerOrder = (order: OrderRow) => {
  const { payments, ...rest } = order;
  const latest = payments.at(-1);
  return {
    ...rest,
    payment: latest
      ? {
          reference: latest.reference,
          status: latest.status,
          payment_method_type: latest.payment_method_type,
          expires_at: latest.expires_at,
          checkout_url: canPayWith(order, latest)
            ? buildCheckoutUrl({
                reference: latest.reference,
                amountInCents: latest.amount_in_cents,
                expiresAt: new Date(latest.expires_at),
                redirectUrl: returnUrl(order.id),
                email: order.email,
                fullName: `${order.first_name} ${order.last_name}`.trim(),
              }, latest.environment)
            : null,
        }
      : null,
  };
};

const findCustomerOrder = async (orderId: number) => {
  const [order] = await ordersRepository.findById(orderId);
  if (!order) throw notFound('Order not found');
  return [toCustomerOrder(order)];
};

// --- Applying Wompi's answer --------------------------------------------------------------

/**
 * Records a Wompi transaction on its attempt and, when it was approved, marks the order as
 * paid. Safe to call many times with the same transaction (webhook retries, API checks).
 * Only transactions of the **active** environment count, and only on attempts made in it: after
 * switching to prod, a sandbox payment can never mark an order as paid.
 */
export const applyTransaction = async (transaction: WompiTransaction, environment: WompiEnvironment) => {
  if (environment !== activeWompiEnvironment()) return;
  const orderId = await paymentsRepository.findOrderIdByReference(transaction.reference);
  if (!orderId) return; // not ours (another integration on the same Wompi account)

  const changed = await withTransaction(async (tx) => {
    // Order first, then its payments: the same lock order as every other writer.
    const orderStatus = await ordersRepository.lockStatus(tx, orderId);
    const attempts = await paymentsRepository.lockByOrder(tx, orderId);
    const attempt = attempts.find((row) => row.reference === transaction.reference);
    if (!orderStatus || !attempt) return null;
    if (attempt.environment !== environment) {
      console.warn('[payments] transaction of another Wompi environment ignored', {
        reference: transaction.reference,
        attempt: attempt.environment,
        transaction: environment,
      });
      return null;
    }

    if (
      transaction.amount_in_cents !== attempt.amount_in_cents ||
      transaction.currency !== attempt.currency
    ) {
      console.error('[payments] transaction does not match its payment', {
        reference: transaction.reference,
        transaction: transaction.id,
        amount_in_cents: transaction.amount_in_cents,
        currency: transaction.currency,
      });
      return null;
    }

    const sameTransaction = attempt.transaction_id === transaction.id;
    if (attempt.status === 'APPROVED') {
      // Only a void (refund) of that same approved transaction changes it.
      if (!(sameTransaction && transaction.status === 'VOIDED')) return null;
      console.warn('[payments] an approved payment was voided', { order: orderId });
    } else if (sameTransaction && FINAL_TRANSACTION_STATUSES.includes(attempt.status)) {
      return null; // a finished transaction does not change
    } else if (sameTransaction && attempt.status === transaction.status) {
      return null;
    }

    await paymentsRepository.update(tx, attempt.id, {
      status: transaction.status,
      transaction_id: transaction.id,
      payment_method_type: transaction.payment_method_type ?? null,
      status_message: transaction.status_message ?? null,
    });

    if (transaction.status !== 'APPROVED') return null;
    if (orderStatus === 'awaiting_payment') {
      await ordersRepository.updateStatus(tx, orderId, 'pending');
      return ordersRepository.findById(orderId, tx);
    }
    if (orderStatus === 'cancelled') {
      console.warn('[payments] payment approved after its order was cancelled: refund it', {
        order: orderId,
        reference: transaction.reference,
      });
    }
    return null;
  });

  if (changed) notifyOrderChange(changed);
};

/** The transaction that decides an attempt: an approved one, else the most recent. */
const decidingTransaction = (transactions: WompiTransaction[]) =>
  transactions.find((transaction) => transaction.status === 'APPROVED') ??
  [...transactions].sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? '')).at(-1);

/** Asks Wompi about the attempts still open (no answer yet, or pending) of the active environment. */
const reconcileOrder = async (orderId: number) => {
  const environment = activeWompiEnvironment();
  for (const reference of await paymentsRepository.findOpenReferences(orderId, environment)) {
    const transaction = decidingTransaction(await fetchTransactionsByReference(reference, environment));
    if (transaction) await applyTransaction(transaction, environment);
  }
};

const reconcileOrFail = async (orderId: number) => {
  try {
    await reconcileOrder(orderId);
  } catch (error) {
    console.error('[payments] could not ask Wompi', error);
    throw serviceUnavailable('The payment provider is not available');
  }
};

type CancelResult = 'cancelled' | 'already_cancelled' | 'paid' | 'in_progress';

/** Cancels an unpaid order (stock back) unless a payment is approved or in progress. */
const cancelUnpaid = async (orderId: number): Promise<CancelResult> => {
  const { result, rows } = await withTransaction(async (tx) => {
    const status = await ordersRepository.lockStatus(tx, orderId);
    if (status === 'cancelled') return { result: 'already_cancelled' as const, rows: null };
    if (status !== 'awaiting_payment') return { result: 'paid' as const, rows: null };

    const attempts = await paymentsRepository.lockByOrder(tx, orderId);
    // A pending attempt of the other environment can never be approved now: it does not block.
    const active = activeWompiEnvironment();
    const blocking = attempts.some(
      (row) => row.status === 'APPROVED' || (row.status === 'PENDING' && row.environment === active)
    );
    if (blocking) {
      return { result: 'in_progress' as const, rows: null };
    }
    await paymentsRepository.expireCreated(tx, orderId);
    await ordersRepository.restoreStock(tx, orderId);
    await ordersRepository.updateStatus(tx, orderId, 'cancelled');
    return { result: 'cancelled' as const, rows: await ordersRepository.findById(orderId, tx) };
  });
  if (rows) notifyOrderChange(rows);
  return result;
};

// --- Throttle for the app's status checks --------------------------------------------------

const globalForPayments = globalThis as typeof globalThis & {
  __mibauuLastReconcile?: Map<number, number>;
};
const lastReconcile = (globalForPayments.__mibauuLastReconcile ??= new Map());

const shouldReconcile = (orderId: number) => {
  const now = Date.now();
  if (now - (lastReconcile.get(orderId) ?? 0) < RECONCILE_EVERY_MS) return false;
  lastReconcile.set(orderId, now);
  if (lastReconcile.size > 1000) lastReconcile.clear();
  return true;
};

// --- Public operations ---------------------------------------------------------------------

export const paymentsService = {
  /** The app's view of one of its orders (asks Wompi first while it is unpaid). */
  getForCustomer: async (orderId: number, token: string | null) => {
    await authorize(orderId, token);
    const [order] = await ordersRepository.findById(orderId);
    if (order?.status === 'awaiting_payment' && shouldReconcile(orderId)) {
      // Best effort: the webhook may not reach this server (e.g. local development).
      await reconcileOrder(orderId).catch((error) =>
        console.warn('[payments] could not ask Wompi', error)
      );
    }
    return findCustomerOrder(orderId);
  },

  /** A new checkout link for an unpaid order (after a declined payment or a closed checkout). */
  retry: async (orderId: number, token: string | null) => {
    await authorize(orderId, token);
    getWompiConfig();
    await reconcileOrFail(orderId);

    await withTransaction(async (tx) => {
      const status = await ordersRepository.lockStatus(tx, orderId);
      if (status !== 'awaiting_payment') throw conflict('The order is not awaiting payment');

      const attempts = await paymentsRepository.lockByOrder(tx, orderId);
      const latest = attempts.at(-1);
      const active = activeWompiEnvironment();
      if (attempts.some((row) => row.status === 'PENDING' && row.environment === active)) {
        throw conflict('A payment is in progress');
      }
      const reusable =
        latest?.status === 'CREATED' &&
        latest.environment === active &&
        latest.expires_at.getTime() - Date.now() > MIN_LINK_LIFETIME_MS;
      if (reusable) return;

      await paymentsRepository.expireCreated(tx, orderId);
      const [{ total }] = await ordersRepository.findById(orderId, tx);
      await createAttempt(tx, { id: orderId, total });
    });
    return findCustomerOrder(orderId);
  },

  /** The customer gives up an unpaid order: it is cancelled and the stock given back. */
  cancelByCustomer: async (orderId: number, token: string | null) => {
    await authorize(orderId, token);
    getWompiConfig();
    await reconcileOrFail(orderId);

    const result = await cancelUnpaid(orderId);
    if (result === 'paid') throw conflict('The order is already paid');
    if (result === 'in_progress') throw conflict('A payment is in progress');
    return findCustomerOrder(orderId);
  },

  /** Webhook: checks the signature and applies `transaction.updated` events. */
  handleEvent: async (body: unknown) => {
    const parsed = wompiEventSchema.safeParse(body);
    if (!parsed.success) throw badRequest('Invalid event');
    // Events of the other environment (e.g. the sandbox dashboard still pointing here after
    // switching to prod) are acknowledged and ignored: they can never change an order.
    const environment = eventEnvironment(parsed.data);
    if (environment !== activeWompiEnvironment()) return;
    if (!isGenuineEvent(parsed.data, environment)) throw badRequest('Invalid signature');
    if (parsed.data.event !== 'transaction.updated') return;

    const transaction = wompiTransactionSchema.safeParse(parsed.data.data.transaction);
    if (!transaction.success) return;
    await applyTransaction(transaction.data, environment);
  },

  /**
   * The customer came back from the checkout. Wompi adds the transaction id: it is looked up
   * in Wompi (never trusted as is) so the result is known even without the webhook.
   */
  handleReturn: async (orderId: number, transactionId: string | undefined) => {
    if (transactionId) {
      try {
        const environment = activeWompiEnvironment();
        const transaction = await fetchTransaction(transactionId, environment);
        const owner = transaction
          ? await paymentsRepository.findOrderIdByReference(transaction.reference)
          : null;
        if (transaction && owner === orderId) await applyTransaction(transaction, environment);
      } catch (error) {
        console.warn('[payments] could not check the returning transaction', error);
      }
    }
    return appDeepLink(orderId);
  },

  /** Cancels the unpaid orders whose last link expired (after asking Wompi about them). */
  sweep: async () => {
    const before = new Date(Date.now() - EXPIRY_GRACE_MS);
    for (const orderId of await paymentsRepository.findExpiredUnpaidOrders(before, SWEEP_BATCH)) {
      try {
        await reconcileOrder(orderId);
        await cancelUnpaid(orderId);
      } catch (error) {
        // Never cancel without knowing: try again on the next sweep.
        console.warn('[payments] could not settle an expired order', orderId, error);
      }
    }
  },
};
