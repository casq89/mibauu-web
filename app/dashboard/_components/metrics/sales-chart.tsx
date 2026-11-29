'use client';

import React from 'react';
import { MetricUnit, SalesBucket } from '@/types/metrics';
import { formatPrice } from '@/utils/format';
import { formatCompactPrice, longBucketLabel, shortBucketLabel } from '@/utils/metrics';
import { pluralize } from '../shared/ui';

const HEIGHT = 240;
const MARGIN = { top: 22, right: 8, bottom: 28, left: 64 };
const MAX_BAR_WIDTH = 24;
const MIN_LABEL_SPACING = 56;

/** Width of an element, kept up to date when it resizes. */
const useElementWidth = <T extends HTMLElement>() => {
  const ref = React.useRef<T>(null);
  const [width, setWidth] = React.useState(0);
  React.useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    setWidth(element.clientWidth);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
};

/** Rounded axis: about 4 clean steps (1, 2, 2.5 or 5 × 10^n) from 0 to just above `max`. */
const niceTicks = (max: number) => {
  if (max <= 0) return [0];
  const raw = max / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((value) => value >= raw)!;
  const ticks: number[] = [];
  for (let value = 0; value < max + step; value += step) ticks.push(value);
  return ticks;
};

/** Bar with a 4px rounded top and a square base. */
const barPath = (x: number, y: number, width: number, height: number) => {
  const r = Math.min(4, width / 2, height);
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${
    x + width
  },${y + r}V${y + height}Z`;
};

type SalesChartProps = { series: SalesBucket[]; unit: MetricUnit };

/** Revenue per day / week / month: one series, columns, hover/focus tooltip per bucket. */
export const SalesChart = ({ series, unit }: SalesChartProps) => {
  const [containerRef, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = React.useState<number | null>(null);

  const maxRevenue = Math.max(0, ...series.map((bucket) => bucket.revenue));
  const ticks = niceTicks(maxRevenue);
  const top = ticks[ticks.length - 1] || 1;

  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const band = series.length > 0 ? plotWidth / series.length : 0;
  const barWidth = Math.max(2, Math.min(MAX_BAR_WIDTH, band - 4));
  const labelEvery = Math.max(1, Math.ceil(MIN_LABEL_SPACING / Math.max(band, 1)));
  const y = (value: number) => MARGIN.top + plotHeight - (value / top) * plotHeight;
  const bandX = (index: number) => MARGIN.left + index * band;

  // Only the best bucket gets a direct label; the axis and the tooltip carry the rest.
  const maxIndex = maxRevenue > 0 ? series.findIndex((bucket) => bucket.revenue === maxRevenue) : -1;
  const activeBucket = active !== null ? series[active] : null;

  return (
    <div ref={containerRef} className="relative" onPointerLeave={() => setActive(null)}>
      {width > 0 ? (
        <svg width={width} height={HEIGHT} role="img" aria-label="Ventas por período" className="block">
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={MARGIN.left}
                x2={width - MARGIN.right}
                y1={y(tick)}
                y2={y(tick)}
                className="stroke-gray-200"
                strokeWidth={1}
                shapeRendering="crispEdges"
              />
              <text
                x={MARGIN.left - 8}
                y={y(tick)}
                dy="0.32em"
                textAnchor="end"
                className="fill-gray-500 text-[11px] tabular-nums"
              >
                {formatCompactPrice(tick)}
              </text>
            </g>
          ))}

          {series.map((bucket, index) => {
            const x = bandX(index) + (band - barWidth) / 2;
            const height = y(0) - y(bucket.revenue);
            const isDimmed = active !== null && active !== index;
            return (
              <g key={bucket.date}>
                {active === index ? (
                  <rect x={bandX(index)} y={MARGIN.top} width={band} height={plotHeight} className="fill-gray-100" />
                ) : null}
                {height > 0 ? (
                  <path
                    d={barPath(x, y(bucket.revenue), barWidth, height)}
                    className={`fill-chart transition-opacity ${isDimmed ? 'opacity-50' : ''}`}
                  />
                ) : null}
                {index === maxIndex ? (
                  <text
                    x={Math.min(Math.max(x + barWidth / 2, MARGIN.left + 24), width - MARGIN.right - 24)}
                    y={y(bucket.revenue) - 6}
                    textAnchor="middle"
                    className="fill-gray-700 text-[11px] font-medium"
                  >
                    {formatCompactPrice(bucket.revenue)}
                  </text>
                ) : null}
                {index % labelEvery === 0 ? (
                  <text
                    x={bandX(index) + band / 2}
                    y={HEIGHT - 8}
                    textAnchor="middle"
                    className="fill-gray-500 text-[11px]"
                  >
                    {shortBucketLabel(bucket.date, unit)}
                  </text>
                ) : null}
                {/* Hit target: the whole column, bigger than the bar. */}
                <rect
                  x={bandX(index)}
                  y={MARGIN.top}
                  width={band}
                  height={plotHeight}
                  fill="transparent"
                  tabIndex={0}
                  aria-label={`${longBucketLabel(bucket.date, unit)}: ${formatPrice(bucket.revenue)}, ${pluralize(
                    bucket.orders,
                    'pedido',
                    'pedidos'
                  )}`}
                  className="outline-none"
                  onPointerEnter={() => setActive(index)}
                  onFocus={() => setActive(index)}
                  onBlur={() => setActive(null)}
                />
              </g>
            );
          })}

          <line
            x1={MARGIN.left}
            x2={width - MARGIN.right}
            y1={y(0)}
            y2={y(0)}
            className="stroke-gray-300"
            strokeWidth={1}
            shapeRendering="crispEdges"
          />
        </svg>
      ) : (
        <div style={{ height: HEIGHT }} />
      )}

      {maxRevenue === 0 && width > 0 ? (
        <p className="pointer-events-none absolute inset-x-0 top-1/3 text-center text-sm text-gray-500">
          Sin ventas en este período
        </p>
      ) : null}

      {activeBucket && active !== null ? (
        <div
          className="pointer-events-none absolute top-0 z-10 w-44 -translate-x-1/2 rounded-lg border border-gray-200 bg-surface px-3 py-2 text-xs shadow-lg"
          style={{
            left: Math.min(Math.max(bandX(active) + band / 2, 88), Math.max(88, width - 88)),
          }}
        >
          <p className="text-sm font-semibold text-gray-900">{formatPrice(activeBucket.revenue)}</p>
          <p className="text-gray-600">{pluralize(activeBucket.orders, 'pedido', 'pedidos')}</p>
          <p className="mt-0.5 text-gray-500">{longBucketLabel(activeBucket.date, unit)}</p>
        </div>
      ) : null}
    </div>
  );
};

/** Same data as the chart, as a table (accessible and exact). */
export const SalesTable = ({ series, unit }: SalesChartProps) => (
  <div className="max-h-72 overflow-y-auto">
    <table className="w-full text-sm">
      <thead className="sticky top-0 bg-surface text-left text-xs text-gray-500">
        <tr>
          <th className="py-2 pr-4 font-medium">Período</th>
          <th className="py-2 pr-4 text-right font-medium">Pedidos</th>
          <th className="py-2 text-right font-medium">Ventas</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {[...series].reverse().map((bucket) => (
          <tr key={bucket.date}>
            <td className="py-1.5 pr-4 text-gray-700">{longBucketLabel(bucket.date, unit)}</td>
            <td className="py-1.5 pr-4 text-right tabular-nums text-gray-700">{bucket.orders}</td>
            <td className="py-1.5 text-right tabular-nums text-gray-900">{formatPrice(bucket.revenue)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
