import { Order, OrderStatus } from '@/types/orders';
import { isTestPayment, needsRefund, ORDER_STATUS_LABELS } from '@/utils/orders';
import { Badge, BadgeTone } from '../shared/ui';

const STATUS_TONES: Record<OrderStatus, BadgeTone> = {
  awaiting_payment: 'pink',
  pending: 'amber',
  confirmed: 'blue',
  shipped: 'violet',
  delivered: 'green',
  cancelled: 'gray',
};

export const OrderStatusBadge = ({ status }: { status: OrderStatus }) => (
  <Badge tone={STATUS_TONES[status]}>{ORDER_STATUS_LABELS[status]}</Badge>
);

/**
 * The order's status, plus «Prueba» when it was paid with Wompi's sandbox (no real money: do
 * not ship it) and «Reembolsar» when a cancelled order had been really paid.
 */
export const OrderBadges = ({ order }: { order: Order }) => (
  <span className="inline-flex flex-wrap items-center gap-1">
    <OrderStatusBadge status={order.status} />
    {isTestPayment(order) ? <Badge tone="violet">Prueba</Badge> : null}
    {needsRefund(order) ? <Badge tone="red">Reembolsar</Badge> : null}
  </span>
);
