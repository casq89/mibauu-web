import { NextResponse } from 'next/server';
import { handle } from '@/server/http/handler';
import { validate } from '@/server/http/validation';
import { paymentReturnQuerySchema } from '@/server/modules/payments/payments.schemas';
import { paymentsService } from '@/server/modules/payments/payments.service';

export const dynamic = 'force-dynamic';

/**
 * Wompi's `redirect-url`: the checkout sends the customer here when it ends. It checks the
 * transaction with Wompi (in case the webhook cannot reach this server) and redirects to the
 * app's deep link, which closes the in-app browser and opens the payment result.
 */
export const GET = handle(async (req) => {
  const search = req.nextUrl.searchParams;
  const { order_id, id } = validate(paymentReturnQuerySchema, {
    order_id: search.get('order_id') ?? undefined,
    id: search.get('id') ?? undefined,
  });
  return NextResponse.redirect(await paymentsService.handleReturn(order_id, id), 302);
});
