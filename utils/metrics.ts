import { MetricRange, MetricUnit } from '@/types/metrics';
import { formatPrice } from './format';

export const METRIC_RANGE_OPTIONS: { value: MetricRange; label: string; previousLabel: string }[] = [
  { value: '7d', label: '7 días', previousLabel: 'los 7 días anteriores' },
  { value: '30d', label: '30 días', previousLabel: 'los 30 días anteriores' },
  { value: '90d', label: '3 meses', previousLabel: 'las 13 semanas anteriores' },
  { value: '12m', label: '12 meses', previousLabel: 'los 12 meses anteriores' },
];

export const BUCKET_LABELS: Record<MetricUnit, string> = {
  day: 'día',
  week: 'semana',
  month: 'mes',
};

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTHS_LONG = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** `YYYY-MM-DD` (a local day sent by the API) -> its parts, with no time zone shifts. */
const parseDay = (day: string) => {
  const [year, month, date] = day.split('-').map(Number);
  return { year, month: month - 1, date };
};

/** "3 nov" (days and weeks) / "nov" (months), for chart axes. */
export const shortBucketLabel = (day: string, unit: MetricUnit) => {
  const { month, date } = parseDay(day);
  return unit === 'month' ? MONTHS[month] : `${date} ${MONTHS[month]}`;
};

/** "3 nov 2026" / "Semana del 3 nov 2026" / "noviembre 2026", for tooltips and tables. */
export const longBucketLabel = (day: string, unit: MetricUnit) => {
  const { year, month, date } = parseDay(day);
  if (unit === 'month') return `${MONTHS_LONG[month]} ${year}`;
  const label = `${date} ${MONTHS[month]} ${year}`;
  return unit === 'week' ? `Semana del ${label}` : label;
};

/** "1 nov – 29 nov 2026" (the year only once when both days share it). */
export const periodLabel = (firstDay: string, lastDay: string) => {
  const first = parseDay(firstDay);
  const last = parseDay(lastDay);
  const start = `${first.date} ${MONTHS[first.month]}${first.year === last.year ? '' : ` ${first.year}`}`;
  return `${start} – ${last.date} ${MONTHS[last.month]} ${last.year}`;
};

const trimDecimal = (value: number) => value.toFixed(1).replace(/\.0$/, '').replace('.', ',');

/** Short money amounts for axes and labels: "$ 950", "$ 45 mil", "$ 1,2 M". */
export const formatCompactPrice = (value: number) => {
  if (Math.abs(value) >= 1_000_000) return `$ ${trimDecimal(value / 1_000_000)} M`;
  if (Math.abs(value) >= 1_000) return `$ ${Math.round(value / 1_000)} mil`;
  return formatPrice(value);
};

/** Relative change vs. the previous period, or null when there is nothing to compare with. */
export const relativeChange = (current: number, previous: number) =>
  previous > 0 ? (current - previous) / previous : null;

/** 0.123 -> "12 %" */
export const formatPercent = (value: number) => `${Math.round(Math.abs(value) * 100)} %`;
