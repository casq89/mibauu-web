import 'server-only';
import { getEnv } from '@/server/config/env';
import { paymentsService } from './payments.service';

// Cancels unpaid orders whose checkout expired (see `paymentsService.sweep`). It runs inside
// the web process, which is enough while production runs a single instance. It is started by
// the first request to an orders/payments route (the app's live status stream connects all
// the time) instead of `instrumentation.ts`, whose bundle cannot import `server-only` modules.

const globalForSweeper = globalThis as typeof globalThis & { __mibauuPaymentSweeper?: boolean };

export const ensurePaymentSweeper = () => {
  if (globalForSweeper.__mibauuPaymentSweeper) return;
  globalForSweeper.__mibauuPaymentSweeper = true;

  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await paymentsService.sweep();
    } catch (error) {
      console.error('[payments] sweep failed', error);
    } finally {
      running = false;
    }
  };
  setInterval(tick, getEnv().PAYMENT_SWEEP_INTERVAL_SECONDS * 1000).unref();
  void tick();
};
