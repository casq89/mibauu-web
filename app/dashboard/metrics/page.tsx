'use client';

import React from 'react';
import { useGetMetrics } from '@/services/metrics/useGetMetrics';
import { MetricRange } from '@/types/metrics';
import { formatPrice } from '@/utils/format';
import { BUCKET_LABELS, METRIC_RANGE_OPTIONS, periodLabel } from '@/utils/metrics';
import { MetricCard, StatusList, TopProductsList } from '../_components/metrics/breakdowns';
import { SalesChart, SalesTable } from '../_components/metrics/sales-chart';
import { StatTile } from '../_components/metrics/stat-tile';
import { ErrorState } from '../_components/shared/states';
import { PageHeader, pluralize } from '../_components/shared/ui';

const RangePicker = ({ value, onChange }: { value: MetricRange; onChange: (range: MetricRange) => void }) => (
  <div role="group" aria-label="Período" className="inline-flex rounded-lg border border-gray-200 bg-surface p-1 shadow-sm">
    {METRIC_RANGE_OPTIONS.map((option) => {
      const isSelected = option.value === value;
      return (
        <button
          key={option.value}
          type="button"
          aria-pressed={isSelected}
          onClick={() => onChange(option.value)}
          className={`rounded-md px-3 py-1.5 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/50 ${
            isSelected ? 'bg-secondary font-medium text-on-secondary' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
          }`}
        >
          {option.label}
        </button>
      );
    })}
  </div>
);

const MetricsSkeleton = () => (
  <div className="animate-pulse space-y-4" aria-label="Cargando">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[...Array(4)].map((_, index) => (
        <div key={index} className="h-28 rounded-2xl bg-gray-200" />
      ))}
    </div>
    <div className="h-80 rounded-2xl bg-gray-200" />
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="h-64 rounded-2xl bg-gray-200" />
      <div className="h-64 rounded-2xl bg-gray-200" />
    </div>
  </div>
);

export default function MetricsPage() {
  const [range, setRange] = React.useState<MetricRange>('30d');
  const [showTable, setShowTable] = React.useState(false);
  const { data, isLoading, isError, refetch, isRefetching, isPlaceholderData } = useGetMetrics(range);
  const previousLabel = METRIC_RANGE_OPTIONS.find((option) => option.value === range)!.previousLabel;

  const renderContent = () => {
    if (isLoading) return <MetricsSkeleton />;
    if (isError || !data) {
      return (
        <section className="rounded-2xl border border-gray-200 bg-surface shadow-sm">
          <ErrorState title="No se pudieron cargar las métricas" onRetry={refetch} isRetrying={isRefetching} />
        </section>
      );
    }
    const { current, previous } = data;
    return (
      // While another range loads, the previous one stays visible (dimmed) instead of a skeleton.
      <div className={`space-y-4 transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`} aria-busy={isPlaceholderData}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile
            label="Ventas"
            value={formatPrice(current.revenue)}
            current={current.revenue}
            previous={previous.revenue}
            previousLabel={previousLabel}
          />
          <StatTile
            label="Pedidos"
            value={String(current.orders)}
            current={current.orders}
            previous={previous.orders}
            previousLabel={previousLabel}
            hint={current.cancelled > 0 ? `+ ${pluralize(current.cancelled, 'cancelado', 'cancelados')}` : undefined}
          />
          <StatTile
            label="Ticket promedio"
            value={formatPrice(current.average_ticket)}
            current={current.average_ticket}
            previous={previous.average_ticket}
            previousLabel={previousLabel}
          />
          <StatTile
            label="Unidades vendidas"
            value={String(current.units)}
            current={current.units}
            previous={previous.units}
            previousLabel={previousLabel}
          />
        </div>

        <MetricCard
          title={`Ventas por ${BUCKET_LABELS[data.unit]}`}
          subtitle="Pasa el cursor sobre una barra para ver el detalle"
          action={
            <button
              type="button"
              onClick={() => setShowTable((value) => !value)}
              aria-pressed={showTable}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-secondary hover:bg-primary/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/50"
            >
              {showTable ? 'Ver gráfico' : 'Ver tabla'}
            </button>
          }
        >
          {showTable ? (
            <SalesTable series={data.series} unit={data.unit} />
          ) : (
            <SalesChart series={data.series} unit={data.unit} />
          )}
        </MetricCard>

        <div className="grid gap-4 lg:grid-cols-2">
          <MetricCard title="Productos más vendidos" subtitle="Top 5 por ventas">
            <TopProductsList products={data.top_products} />
          </MetricCard>
          <MetricCard title="Pedidos por estado" subtitle="Pedidos creados en el período, en su estado actual">
            <StatusList statuses={data.statuses} />
          </MetricCard>
        </div>

        <p className="text-xs text-gray-500">
          Las ventas suman los pedidos no cancelados (pendientes, confirmados, enviados y entregados) según su
          fecha de creación, en hora de Colombia.
        </p>
      </div>
    );
  };

  return (
    <div className="space-y-4 p-3 md:p-4">
      <PageHeader title="Métricas" countLabel={data ? periodLabel(data.first_day, data.last_day) : null} />
      <RangePicker value={range} onChange={setRange} />
      {renderContent()}
    </div>
  );
}
