import { OrderStatus } from '@/types/orders';
import { ORDER_STATUS_LABELS } from '@/utils/orders';
import { Badge, BadgeTone } from '../shared/ui';

const STATUS_TONES: Record<OrderStatus, BadgeTone> = {
  pending: 'amber',
  confirmed: 'blue',
  shipped: 'violet',
  delivered: 'green',
  cancelled: 'gray',
};

export const OrderStatusBadge = ({ status }: { status: OrderStatus }) => (
  <Badge tone={STATUS_TONES[status]}>{ORDER_STATUS_LABELS[status]}</Badge>
);
