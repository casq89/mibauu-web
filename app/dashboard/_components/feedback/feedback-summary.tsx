'use client';

import React from 'react';
import { Feedback } from '@/types/feedback';
import {
  countReasons,
  formatNps,
  NPS_SEGMENT_PLURALS,
  NPS_SEGMENTS,
  npsBreakdown,
  npsSegment,
  NpsSegment,
} from '@/utils/feedback';
import { formatPercent } from '@/utils/metrics';
import { MetricCard } from '../metrics/breakdowns';
import { pluralize } from '../shared/ui';

type FeedbackSummaryProps = {
  current: Feedback[];
  /** Same-length period right before `current`; null for the whole history. */
  previous: Feedback[] | null;
  /** "los 30 días anteriores" */
  previousLabel: string;
};

const Tile = ({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) => (
  <div className="rounded-2xl border border-gray-200 bg-surface p-4 shadow-sm">
    <p className="text-sm text-gray-500">{label}</p>
    <p className="mt-1 text-2xl font-semibold tabular-nums text-gray-900 md:text-3xl">{value}</p>
    {children ? <p className="mt-1 text-xs leading-5">{children}</p> : null}
  </div>
);

/** NPS change in points (not percent): arrow + word, not color alone. */
const NpsChange = ({ current, previous, previousLabel }: { current: number | null; previous: number | null; previousLabel: string }) => {
  if (current === null) return <span className="text-gray-500">Sin respuestas en este período</span>;
  if (previous === null) return <span className="text-gray-500">Sin datos de {previousLabel}</span>;
  const diff = current - previous;
  if (diff === 0) return <span className="text-gray-500">Igual que {previousLabel}</span>;
  const isUp = diff > 0;
  return (
    <>
      <span className={`font-medium ${isUp ? 'text-green-700' : 'text-red-700'}`}>
        <span aria-hidden>{isUp ? '▲' : '▼'}</span> {isUp ? 'Subió' : 'Bajó'} {pluralize(Math.abs(diff), 'punto', 'puntos')}
      </span>{' '}
      <span className="text-gray-500">vs. {previousLabel}</span>
    </>
  );
};

const SEGMENT_BAR_CLASSES: Record<NpsSegment, string> = {
  promoter: 'bg-green-500',
  passive: 'bg-amber-400',
  detractor: 'bg-red-500',
};

/** Answers per score 0–10, one column each, colored by segment (segment names in the legend). */
const ScoreDistribution = ({ items }: { items: Feedback[] }) => {
  const counts = Array.from({ length: 11 }, (_, score) => items.filter((item) => item.nps_score === score).length);
  const max = Math.max(...counts, 1);
  return (
    <div>
      <ol className="flex h-32 items-end gap-1.5" aria-label="Respuestas por nota">
        {counts.map((count, score) => (
          <li key={score} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[11px] tabular-nums text-gray-500">{count || ''}</span>
            <div
              className={`w-full rounded-t ${count ? SEGMENT_BAR_CLASSES[npsSegment(score)] : 'bg-gray-100'}`}
              style={{ height: count ? `${Math.max((count / max) * 100, 4)}%` : '2px' }}
              title={`Nota ${score}: ${pluralize(count, 'respuesta', 'respuestas')}`}
            />
            <span className="sr-only">
              Nota {score}: {pluralize(count, 'respuesta', 'respuestas')}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-1 flex gap-1.5" aria-hidden>
        {counts.map((_, score) => (
          <span key={score} className="flex-1 text-center text-xs tabular-nums text-gray-600">
            {score}
          </span>
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600">
        {NPS_SEGMENTS.map((segment) => (
          <li key={segment} className="flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-sm ${SEGMENT_BAR_CLASSES[segment]}`} aria-hidden />
            {NPS_SEGMENT_PLURALS[segment]} ({segment === 'promoter' ? '9–10' : segment === 'passive' ? '7–8' : '0–6'})
          </li>
        ))}
      </ul>
    </div>
  );
};

const ReasonList = ({ items, empty }: { items: Feedback[]; empty: string }) => {
  const reasons = countReasons(items).slice(0, 5);
  if (reasons.length === 0) return <p className="py-4 text-sm text-gray-500">{empty}</p>;
  const max = reasons[0].count;
  return (
    <ol className="space-y-2.5">
      {reasons.map((reason) => (
        <li key={reason.id}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-gray-900">{reason.label}</span>
            <span className="tabular-nums text-gray-600">
              {pluralize(reason.count, 'vez', 'veces')}
              <span className="ml-2 inline-block w-10 text-right text-xs text-gray-500">
                {formatPercent(reason.count / items.length)}
              </span>
            </span>
          </div>
          <div className="mt-1 h-2 w-full rounded-r bg-gray-100">
            <div className="h-2 rounded-r bg-chart" style={{ width: `${(reason.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
};

/** NPS, segment shares, score distribution and top reasons for the selected period. */
export const FeedbackSummary = ({ current, previous, previousLabel }: FeedbackSummaryProps) => {
  const nps = npsBreakdown(current);
  const previousNps = previous ? npsBreakdown(previous).score : null;
  const share = (count: number) => (nps.total ? formatPercent(count / nps.total) : '—');
  const toImprove = current.filter((item) => npsSegment(item.nps_score) !== 'promoter');
  const liked = current.filter((item) => npsSegment(item.nps_score) === 'promoter');
  const pending = current.filter((item) => item.status === 'new').length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Tile label="NPS" value={nps.score === null ? '—' : formatNps(nps.score)}>
          {previous ? (
            <NpsChange current={nps.score} previous={previousNps} previousLabel={previousLabel} />
          ) : (
            <span className="text-gray-500">De −100 a +100</span>
          )}
        </Tile>
        <Tile label="Respuestas" value={String(nps.total)}>
          <span className="text-gray-500">{pluralize(pending, 'sin revisar', 'sin revisar')}</span>
        </Tile>
        <Tile label={NPS_SEGMENT_PLURALS.promoter} value={share(nps.promoter)}>
          <span className="text-gray-500">Nota 9–10 · {nps.promoter}</span>
        </Tile>
        <Tile label={NPS_SEGMENT_PLURALS.detractor} value={share(nps.detractor)}>
          <span className="text-gray-500">Nota 0–6 · {nps.detractor}</span>
        </Tile>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <MetricCard title="Distribución de notas" subtitle="¿Qué tan probable es que recomienden Amibauu?">
          <ScoreDistribution items={current} />
        </MetricCard>
        <MetricCard title="Qué mejorar" subtitle={`Motivos de ${pluralize(toImprove.length, 'respuesta', 'respuestas')} con nota 0–8`}>
          <ReasonList items={toImprove} empty="Nadie eligió motivos para mejorar en este período." />
        </MetricCard>
        <MetricCard title="Lo que más gusta" subtitle={`Motivos de ${pluralize(liked.length, 'promotor', 'promotores')}`}>
          <ReasonList items={liked} empty="Ningún promotor eligió motivos en este período." />
        </MetricCard>
      </div>
    </div>
  );
};
