import 'server-only';
import type { NextRequest } from 'next/server';

/** Header with the token returned by POST /api/mobile/orders. */
export const ORDER_TOKEN_HEADER = 'x-order-token';

export const orderTokenOf = (req: NextRequest) => req.headers.get(ORDER_TOKEN_HEADER);
