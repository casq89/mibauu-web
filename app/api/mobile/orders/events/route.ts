import { handle } from '@/server/http/handler';
import { validate } from '@/server/http/validation';
import { onDevice, type OrderChange } from '@/server/modules/orders/orders.events';
import { deviceIdQuerySchema } from '@/server/modules/orders/orders.schemas';
import { ordersService } from '@/server/modules/orders/orders.service';
import { ensurePaymentSweeper } from '@/server/modules/payments/payments.sweeper';

// A stream cannot be prerendered or cached, and needs the Node runtime for the event bus.
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Cloudflare closes a connection after ~100 s without data. */
const PING_INTERVAL_MS = 25_000;
/** How long the client waits before it reconnects on its own. */
const RETRY_MS = 5_000;

const HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  // `no-transform` and `Content-Encoding: none` keep Next's compression (and proxies) from
  // holding the response back until it ends.
  'Cache-Control': 'no-cache, no-transform',
  'Content-Encoding': 'none',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
};

// Only id, status and date: the stream is public, so it carries no customer data.
const toPayload = ({ id, status, updated_at }: Pick<OrderChange, 'id' | 'status' | 'updated_at'>) => ({
  id,
  status,
  updated_at,
});

const frame = (event: string, data: unknown) =>
  `event: ${event}\ndata: ${JSON.stringify({ data })}\n\n`;

/**
 * Live order status of one device (SSE): a `snapshot` with all its orders on connect, then an
 * `order` event for each order created or changed. A reconnection starts with a new snapshot,
 * so nothing is lost while the app was offline.
 */
export const GET = handle(async (req) => {
  ensurePaymentSweeper();
  const { device_id } = validate(deviceIdQuerySchema, {
    device_id: req.nextUrl.searchParams.get('device_id') ?? undefined,
  });

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (text: string) => controller.enqueue(encoder.encode(text));

      let closed = false;
      let snapshotSent = false;
      const pending: OrderChange[] = [];
      /** Stops the timers and the subscription; false if it was already stopped. */
      const stop = () => {
        if (closed) return false;
        closed = true;
        clearInterval(ping);
        unsubscribe();
        return true;
      };
      const close = () => {
        if (!stop()) return;
        try {
          controller.close();
        } catch {
          // already closed by the client
        }
      };
      cleanup = close;

      // Subscribe before reading the snapshot: a change in between is queued, not lost.
      const unsubscribe = onDevice(device_id, (change) => {
        if (!snapshotSent) return void pending.push(change);
        try {
          send(frame('order', toPayload(change)));
        } catch {
          close();
        }
      });
      const ping = setInterval(() => {
        try {
          send(': ping\n\n');
        } catch {
          close();
        }
      }, PING_INTERVAL_MS);
      req.signal.addEventListener('abort', close);

      try {
        send(`retry: ${RETRY_MS}\n\n`);
        const rows = await ordersService.statusesByDevice(device_id);
        if (closed) return;
        send(frame('snapshot', rows.map(toPayload)));
        snapshotSent = true;
        for (const change of pending) send(frame('order', toPayload(change)));
      } catch (error) {
        console.error('[api] order events stream failed', error);
        if (stop()) controller.error(error);
      }
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, { headers: HEADERS });
});
