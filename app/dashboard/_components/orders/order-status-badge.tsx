import { Order, OrderStatus } from '@/types/orders';
import { needsRefund, ORDER_STATUS_LABELS } from '@/utils/orders';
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

/** The order's status, plus «Reembolsar» when a cancelled order had been paid. */
export const OrderBadges = ({ order }: { order: Order }) => (
  <span className="inline-flex flex-wrap items-center gap-1">
    <OrderStatusBadge status={order.status} />
    {needsRefund(order) ? <Badge tone="red">Reembolsar</Badge> : null}
  </span>
);
