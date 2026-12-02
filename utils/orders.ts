import axios from 'axios';
import { toast } from 'react-toastify';
import { Order, OrderStatus, PaymentStatus } from '@/types/orders';
import { handleError } from './requests';

/** Workflow order; `delivered` and `cancelled` are final (enforced by the API). */
export const ORDER_STATUSES: OrderStatus[] = [
  'awaiting_payment',
  'pending',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  awaiting_payment: 'Esperando pago',
  pending: 'Pendiente',
  confirmed: 'Confirmado',
  shipped: 'Enviado',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  CREATED: 'Sin pagar',
  PENDING: 'En proceso',
  APPROVED: 'Aprobado',
  DECLINED: 'Rechazado',
  VOIDED: 'Anulado',
  ERROR: 'Error',
  EXPIRED: 'Vencido',
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CARD: 'Tarjeta',
  PSE: 'PSE',
  NEQUI: 'Nequi',
  BANCOLOMBIA_TRANSFER: 'Botón Bancolombia',
  BANCOLOMBIA_QR: 'QR Bancolombia',
  DAVIPLATA: 'Daviplata',
};

export const paymentMethodLabel = (type: string | null) =>
  type ? (PAYMENT_METHOD_LABELS[type] ?? type) : '—';

export const isFinalStatus = (status: OrderStatus) => status === 'delivered' || status === 'cancelled';

/** Orders staff must handle: paid and not finished (unpaid ones still hold their stock). */
export const isActiveOrder = (order: Order) =>
  !isFinalStatus(order.status) && order.status !== 'awaiting_payment';

export const approvedPayment = (order: Order) =>
  order.payments.find((payment) => payment.status === 'APPROVED') ?? null;

/** Paid with Wompi's sandbox (test cards): no real money was received, do not ship it. */
export const isTestPayment = (order: Order) => approvedPayment(order)?.environment === 'test';

/** A cancelled order whose payment was approved: the money must be returned from Wompi. */
export const needsRefund = (order: Order) =>
  order.status === 'cancelled' && approvedPayment(order) !== null && !isTestPayment(order);

export const customerName = (order: Order) => `${order.first_name} ${order.last_name}`.trim();

export const totalUnits = (order: Order) => order.items.reduce((sum, item) => sum + item.quantity, 0);

export const orderCode = (order: Pick<Order, 'id'>) => `#${order.id}`;

const ORDER_ERROR_MESSAGES: Record<string, string> = {
  'The order is already delivered and cannot change': 'Este pedido ya fue entregado y no se puede cambiar.',
  'The order is already cancelled and cannot change': 'Este pedido ya fue cancelado y no se puede cambiar.',
  'The order is awaiting payment and cannot change':
    'Este pedido todavía no está pagado: se confirma solo cuando Wompi aprueba el pago.',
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
