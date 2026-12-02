import { handle } from '@/server/http/handler';
import { ok } from '@/server/http/responses';
import { readJson } from '@/server/http/validation';
import { paymentsService } from '@/server/modules/payments/payments.service';
import { ensurePaymentSweeper } from '@/server/modules/payments/payments.sweeper';

/**
 * Wompi events (set this URL in Wompi's dashboard: Desarrolladores › URL de eventos).
 * Only signed events are applied; anything else answers 400. Wompi retries non-200 answers.
 */
export const POST = handle(async (req) => {
  ensurePaymentSweeper();
  await paymentsService.handleEvent(await readJson(req));
  return ok({ received: true });
});
