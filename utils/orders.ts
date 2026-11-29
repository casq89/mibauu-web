import axios from 'axios';
import { toast } from 'react-toastify';
import { Order, OrderStatus } from '@/types/orders';
import { handleError } from './requests';

/** Workflow order; `delivered` and `cancelled` are final (enforced by the API). */
export const ORDER_STATUSES: OrderStatus[] = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmado',
  shipped: 'Enviado',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};

export const isFinalStatus = (status: OrderStatus) => status === 'delivered' || status === 'cancelled';

/** Orders still being handled (their stock is reserved). */
export const isActiveOrder = (order: Order) => !isFinalStatus(order.status);

export const customerName = (order: Order) => `${order.first_name} ${order.last_name}`.trim();

export const totalUnits = (order: Order) => order.items.reduce((sum, item) => sum + item.quantity, 0);

export const orderCode = (order: Pick<Order, 'id'>) => `#${order.id}`;

const ORDER_ERROR_MESSAGES: Record<string, string> = {
  'The order is already delivered and cannot change': 'Este pedido ya fue entregado y no se puede cambiar.',
  'The order is already cancelled and cannot change': 'Este pedido ya fue cancelado y no se puede cambiar.',
};

/** Spanish toast for the known API errors, generic handling otherwise. */
export const handleOrderError = (error: unknown) => {
  const message = axios.isAxiosError(error) ? error.response?.data?.error : undefined;
  if (typeof message === 'string' && ORDER_ERROR_MESSAGES[message]) {
    toast.error(ORDER_ERROR_MESSAGES[message]);
    return false;
  }
  return handleError(error);
};
