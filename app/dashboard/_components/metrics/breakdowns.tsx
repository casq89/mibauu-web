'use client';

import React from 'react';
import { OrderStatus } from '@/types/orders';
import { TopProduct } from '@/types/metrics';
import { formatPrice } from '@/utils/format';
import { formatPercent } from '@/utils/metrics';
import { ORDER_STATUS_LABELS } from '@/utils/orders';
import { pluralize } from '../shared/ui';

/** Card with a title and an optional subtitle, used by every block of the metrics screen. */
export const MetricCard = ({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <section className="rounded-2xl border border-gray-200 bg-surface p-4 shadow-sm">
    <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 className="text-base font-semibold text-gray-900">{title}</h2>
        {subtitle ? <p className="text-xs text-gray-500">{subtitle}</p> : null}
      </div>
      {action}
    </div>
    {children}
  </section>
);

/** Horizontal bar on a shared baseline: square start, 4px rounded end. */
const Bar = ({ ratio, thick = false }: { ratio: number; thick?: boolean }) => (
  <div className={`w-full rounded-r bg-gray-100 ${thick ? 'h-3' : 'h-2'}`}>
    {ratio > 0 ? (
      <div
        className={`rounded-r bg-chart ${thick ? 'h-3' : 'h-2'}`}
        style={{ width: `${Math.max(ratio * 100, 1)}%` }}
      />
    ) : null}
  </div>
);

/** Best sellers ranked by revenue, largest first. */
export const TopProductsList = ({ products }: { products: TopProduct[] }) => {
  if (products.length === 0) {
    return <p className="py-8 text-center text-sm text-gray-500">Aún no hay ventas en este período.</p>;
  }
  const max = products[0].revenue || 1;
  return (
    <ol className="space-y-3">
      {products.map((product, index) => (
        <li key={`${product.product_id ?? 'deleted'}-${product.name}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-gray-900" title={product.name}>
              <span className="mr-1.5 text-gray-500">{index + 1}.</span>
              {product.name}
              {product.product_id === null ? <span className="text-gray-500"> (eliminado)</span> : null}
            </span>
            <span className="shrink-0 font-medium tabular-nums text-gray-900">{formatPrice(product.revenue)}</span>
          </div>
          <div className="mt-1 flex items-center gap-3">
            <Bar ratio={product.revenue / max} thick />
            <span className="w-24 shrink-0 text-right text-xs text-gray-500">
              {pluralize(product.units, 'unidad', 'unidades')}
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
};

/** Orders created in the period per status, in workflow order, with their share. */
export const StatusList = ({ statuses }: { statuses: { status: OrderStatus; count: number }[] }) => {
  const total = statuses.reduce((sum, row) => sum + row.count, 0);
  if (total === 0) {
    return <p className="py-8 text-center text-sm text-gray-500">No se crearon pedidos en este período.</p>;
  }
  return (
    <ul className="space-y-3">
      {statuses.map(({ status, count }) => (
        <li key={status}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-gray-900">{ORDER_STATUS_LABELS[status]}</span>
            <span className="tabular-nums text-gray-900">
              <span className="font-medium">{count}</span>
              <span className="ml-2 inline-block w-10 text-right text-xs text-gray-500">
                {formatPercent(count / total)}
              </span>
            </span>
          </div>
          <div className="mt-1">
            <Bar ratio={count / total} />
          </div>
        </li>
      ))}
    </ul>
  );
};
