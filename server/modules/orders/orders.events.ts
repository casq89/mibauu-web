import 'server-only';
import { EventEmitter } from 'node:events';
import type { OrderStatus } from './orders.schemas';

/** What the mobile app is told when an order is created or changes status. */
export type OrderChange = {
  id: number;
  device_id: string;
  status: OrderStatus;
  updated_at: Date;
};

// In-memory bus: it only reaches clients connected to this process, which is enough while
// production runs a single instance (`mibauu-web.service`). With more instances, replace it
// with Postgres LISTEN/NOTIFY; the SSE route only depends on `onDevice` and `emitOrderChanged`.
//
// Kept on `globalThis` because Next compiles each route into its own bundle (and `next dev`
// reloads modules): a module-level emitter would be a different copy in the route that
// emits (PUT /api/orders/:id) and the one that listens (the SSE stream).
const globalForBus = globalThis as typeof globalThis & { __mibauuOrderEvents?: EventEmitter };

// One listener per open connection, so there is no fixed limit.
const bus = (globalForBus.__mibauuOrderEvents ??= new EventEmitter().setMaxListeners(0));

const channel = (deviceId: string) => `device:${deviceId}`;

/** Call it after the transaction that changed the order has committed. */
export const emitOrderChanged = (change: OrderChange) => {
  bus.emit(channel(change.device_id), change);
};

/** Same as `emitOrderChanged`, from the rows a repository returned (no-op when empty). */
export const notifyOrderChange = ([order]: OrderChange[]) => {
  if (!order) return;
  emitOrderChanged({
    id: order.id,
    device_id: order.device_id,
    status: order.status,
    updated_at: order.updated_at,
  });
};

/** Listens to the orders of one device. Returns the function that stops listening. */
export const onDevice = (deviceId: string, listener: (change: OrderChange) => void) => {
  bus.on(channel(deviceId), listener);
  return () => {
    bus.off(channel(deviceId), listener);
  };
};
