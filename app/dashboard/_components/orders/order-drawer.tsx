'use client';

import React from 'react';
import { useConfirmAlert } from '@/hooks/use-confirm-alert';
import { usePutOrderStatus } from '@/services/orders/usePutOrderStatus';
import { Order, OrderStatus } from '@/types/orders';
import { formatDateTime, formatPrice } from '@/utils/format';
import {
  approvedPayment,
  customerName,
  isFinalStatus,
  isTestPayment,
  needsRefund,
  ORDER_STATUS_LABELS,
  orderCode,
  PAYMENT_STATUS_LABELS,
  paymentMethodLabel,
} from '@/utils/orders';
import { Field, inputClass } from '../shared/form';
import { FormDrawer } from '../shared/form-drawer';
import { pluralize } from '../shared/ui';
import { OrderStatusBadge } from './order-status-badge';

/** Statuses that can be picked in the select; cancelling has its own button. */
const SELECTABLE_STATUSES: OrderStatus[] = ['pending', 'confirmed', 'shipped', 'delivered'];

type OrderDrawerProps = {
  order: Order;
  onClose: () => void;
};

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="space-y-2">
    <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">{title}</h3>
    {children}
  </section>
);

const InfoRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="grid grid-cols-[6rem_1fr] gap-2 text-sm">
    <dt className="text-gray-500">{label}</dt>
    <dd className="min-w-0 break-words text-gray-900">{children}</dd>
  </div>
);

const CustomerInfo = ({ order }: { order: Order }) => (
  <Section title="Cliente">
    <dl className="space-y-1.5 rounded-xl border border-gray-200 p-4">
      <InfoRow label="Nombre">{customerName(order)}</InfoRow>
      <InfoRow label="Correo">
        <a href={`mailto:${order.email}`} className="text-secondary hover:underline">
          {order.email}
        </a>
      </InfoRow>
      <InfoRow label="Teléfono">
        <a href={`tel:${order.phone}`} className="text-secondary hover:underline">
          {order.phone}
        </a>
      </InfoRow>
      <InfoRow label="Dirección">
        {order.address}, {order.city}
      </InfoRow>
      {order.notes ? <InfoRow label="Nota">{order.notes}</InfoRow> : null}
    </dl>
  </Section>
);

const OrderItems = ({ order }: { order: Order }) => (
  <Section title={`Productos (${pluralize(order.items.length, 'línea', 'líneas')})`}>
    <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
      {order.items.map((item) => (
        <li key={item.id} className="flex items-start justify-between gap-3 p-3 text-sm">
          <div className="min-w-0">
            <p className="font-medium text-gray-900">{item.product_name}</p>
            <p className="text-gray-500">
              {item.quantity} × {formatPrice(item.unit_price)}
              {item.unit_price < item.original_price ? (
                <span className="ml-1 text-xs text-gray-400 line-through">{formatPrice(item.original_price)}</span>
              ) : null}
            </p>
            {item.product_id === null ? (
              <p className="text-xs italic text-gray-400">El producto ya no existe en el catálogo</p>
            ) : null}
          </div>
          <span className="whitespace-nowrap font-medium text-gray-900">{formatPrice(item.subtotal)}</span>
        </li>
      ))}
      <li className="flex items-center justify-between p-3 text-sm font-semibold text-gray-900">
        <span>Total</span>
        <span>{formatPrice(order.total)}</span>
      </li>
    </ul>
  </Section>
);

const PaymentInfo = ({ order }: { order: Order }) => {
  if (order.payments.length === 0) return null;
  const approved = approvedPayment(order);
  return (
    <Section title="Pago (Wompi)">
      {isTestPayment(order) ? (
        <p role="note" className="rounded-xl border border-violet-200 bg-violet-50 p-3 text-sm text-violet-800">
          Pagado en el modo de pruebas de Wompi: no se recibió dinero. No lo despaches; puedes cancelarlo.
        </p>
      ) : null}
      {needsRefund(order) ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          El pago fue aprobado pero el pedido está cancelado: devuelve el dinero desde el panel de Wompi
          (referencia {approved?.reference}).
        </p>
      ) : null}
      <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
        {[...order.payments].reverse().map((payment) => (
          <li key={payment.id} className="space-y-1 p-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium text-gray-900">
                {PAYMENT_STATUS_LABELS[payment.status]}
                {payment.environment === 'test' ? (
                  <span className="ml-2 rounded bg-violet-50 px-1.5 py-0.5 text-xs font-medium text-violet-700">
                    Prueba
                  </span>
                ) : null}
              </span>
              <span className="text-gray-500">{paymentMethodLabel(payment.payment_method_type)}</span>
            </div>
            <p className="break-all text-xs text-gray-500">
              Ref. {payment.reference}
              {payment.transaction_id ? ` · Transacción ${payment.transaction_id}` : ''}
            </p>
            <p className="text-xs text-gray-500">Actualizado el {formatDateTime(payment.updated_at)}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
};

export const OrderDrawer = ({ order, onClose }: OrderDrawerProps) => {
  const [status, setStatus] = React.useState<OrderStatus>(order.status);
  const { handleConfirmAlert } = useConfirmAlert();
  const { mutate: updateStatus, isPending } = usePutOrderStatus();
  const isAwaitingPayment = order.status === 'awaiting_payment';
  // Unpaid orders are moved only by Wompi (paid) or by the expiry (cancelled).
  const isFinal = isFinalStatus(order.status) || isAwaitingPayment;
  const isDirty = status !== order.status;

  const save = () => updateStatus({ id: order.id, status }, { onSuccess: onClose });

  const handleSubmit = (event?: React.FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    if (!isDirty) return;
    if (status !== 'delivered') return save();
    handleConfirmAlert({
      title: 'Marcar como entregado',
      message: `Después de marcar el pedido ${orderCode(order)} como entregado ya no podrás cambiar su estado ni cancelarlo.`,
      onclick: async () => save(),
    });
  };

  const handleCancel = isFinal
    ? undefined
    : () =>
        handleConfirmAlert({
          title: 'Cancelar pedido',
          message: `¿Seguro que quieres cancelar el pedido ${orderCode(order)}? Las unidades vuelven al stock y el pedido ya no se podrá reactivar.${
            approvedPayment(order) && !isTestPayment(order)
              ? ' El cliente ya pagó: tendrás que devolverle el dinero desde el panel de Wompi.'
              : ''
          }`,
          onclick: async () => updateStatus({ id: order.id, status: 'cancelled' }, { onSuccess: onClose }),
        });

  return (
    <FormDrawer
      title={`Pedido ${orderCode(order)}`}
      subtitle={`Creado el ${formatDateTime(order.created_at)}`}
      isDirty={isDirty}
      isBusy={isPending}
      isSubmitting={isPending}
      submitLabel="Guardar estado"
      submitDisabled={isFinal || !isDirty}
      onSubmit={handleSubmit}
      onClose={onClose}
      onDelete={handleCancel}
      deleteLabel="Cancelar pedido"
      closeLabel="Cerrar"
    >
      <Section title="Estado">
        {isAwaitingPayment ? (
          <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
            <OrderStatusBadge status={order.status} />
            <span>
              El cliente todavía no ha pagado. Pasa a «Pendiente» cuando Wompi apruebe el pago; si no paga a
              tiempo se cancela solo y las unidades vuelven al stock.
            </span>
          </div>
        ) : isFinal ? (
          <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
            <OrderStatusBadge status={order.status} />
            <span>
              {order.status === 'cancelled'
                ? 'El pedido fue cancelado y sus unidades volvieron al stock.'
                : 'El pedido fue entregado.'}{' '}
              Ya no se puede cambiar.
            </span>
          </div>
        ) : (
          <Field
            label="Estado del pedido"
            htmlFor="status"
            hint={
              status === 'delivered'
                ? 'Entregado es definitivo: después no se podrá cambiar ni cancelar.'
                : 'Para cancelar usa el botón "Cancelar pedido"; el stock se devuelve.'
            }
          >
            <select
              id="status"
              value={status}
              onChange={(event) => setStatus(event.target.value as OrderStatus)}
              className={`${inputClass(false)} sm:w-60`}
            >
              {SELECTABLE_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {ORDER_STATUS_LABELS[value]}
                </option>
              ))}
            </select>
          </Field>
        )}
      </Section>

      <PaymentInfo order={order} />
      <CustomerInfo order={order} />
      <OrderItems order={order} />
    </FormDrawer>
  );
};
