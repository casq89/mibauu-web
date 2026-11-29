'use client';

import React from 'react';
import { Order } from '@/types/orders';
import { formatDateTime, formatPrice } from '@/utils/format';
import { customerName, orderCode, totalUnits } from '@/utils/orders';
import { IconButton, pluralize } from '../shared/ui';
import { OrderStatusBadge } from './order-status-badge';

type OrdersTableProps = {
  orders: Order[];
  onOpen: (order: Order) => void;
};

const EyeIcon = () => (
  <svg aria-hidden className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z"
    />
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
  </svg>
);

const unitsLabel = (order: Order) => pluralize(totalUnits(order), 'unidad', 'unidades');

const productsSummary = (order: Order) => {
  const [first, ...rest] = order.items;
  if (!first) return '';
  return rest.length ? `${first.product_name} y ${pluralize(rest.length, 'más', 'más')}` : first.product_name;
};

const OrderRow = ({ order, onOpen }: { order: Order; onOpen: (order: Order) => void }) => {
  const isCancelled = order.status === 'cancelled';
  return (
    <tr className={`transition-colors hover:bg-gray-50 ${isCancelled ? 'bg-gray-50/60' : ''}`}>
      <td className="whitespace-nowrap py-3 pl-4 pr-3">
        <button
          type="button"
          onClick={() => onOpen(order)}
          className="font-semibold text-gray-900 hover:text-secondary hover:underline focus:outline-none focus-visible:underline"
        >
          {orderCode(order)}
        </button>
        <p className="text-xs text-gray-500">{formatDateTime(order.created_at)}</p>
      </td>
      <td className={`px-3 py-3 ${isCancelled ? 'opacity-60' : ''}`}>
        <p className="max-w-[14rem] truncate font-medium text-gray-900">{customerName(order)}</p>
        <p className="max-w-[14rem] truncate text-sm text-gray-500">{order.city}</p>
      </td>
      <td className={`px-3 py-3 text-sm ${isCancelled ? 'opacity-60' : ''}`}>
        <p className="max-w-xs truncate text-gray-700">{productsSummary(order)}</p>
        <p className="text-xs text-gray-500">{unitsLabel(order)}</p>
      </td>
      <td className={`whitespace-nowrap px-3 py-3 text-right text-sm font-medium text-gray-900 ${isCancelled ? 'line-through opacity-60' : ''}`}>
        {formatPrice(order.total)}
      </td>
      <td className="px-3 py-3">
        <OrderStatusBadge status={order.status} />
      </td>
      <td className="py-3 pl-3 pr-4 text-right">
        <IconButton label={`Ver pedido ${orderCode(order)}`} onClick={() => onOpen(order)}>
          <EyeIcon />
        </IconButton>
      </td>
    </tr>
  );
};

const OrderCard = ({ order, onOpen }: { order: Order; onOpen: (order: Order) => void }) => (
  <li>
    <button type="button" onClick={() => onOpen(order)} className="w-full space-y-1 p-4 text-left hover:bg-gray-50">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-gray-900">{orderCode(order)}</span>
        <OrderStatusBadge status={order.status} />
      </div>
      <p className="truncate text-sm text-gray-900">
        {customerName(order)} · <span className="text-gray-500">{order.city}</span>
      </p>
      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>
          {formatDateTime(order.created_at)} · {unitsLabel(order)}
        </span>
        <span className={`text-sm font-medium text-gray-900 ${order.status === 'cancelled' ? 'line-through' : ''}`}>
          {formatPrice(order.total)}
        </span>
      </div>
    </button>
  </li>
);

export const OrdersTable = ({ orders, onOpen }: OrdersTableProps) => (
  <>
    <div className="hidden overflow-x-auto md:block">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
          <tr>
            <th scope="col" className="py-3 pl-4 pr-3">Pedido</th>
            <th scope="col" className="px-3 py-3">Cliente</th>
            <th scope="col" className="px-3 py-3">Productos</th>
            <th scope="col" className="px-3 py-3 text-right">Total</th>
            <th scope="col" className="px-3 py-3">Estado</th>
            <th scope="col" className="py-3 pl-3 pr-4 text-right">
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-surface">
          {orders.map((order) => (
            <OrderRow key={order.id} order={order} onOpen={onOpen} />
          ))}
        </tbody>
      </table>
    </div>
    <ul className="divide-y divide-gray-100 md:hidden">
      {orders.map((order) => (
        <OrderCard key={order.id} order={order} onOpen={onOpen} />
      ))}
    </ul>
  </>
);
