'use client';

import React from 'react';
import { useGetFeedback } from '@/services/feedback/useGetFeedback';
import { usePutFeedbackStatus } from '@/services/feedback/usePutFeedbackStatus';
import { FeedbackStatus } from '@/types/feedback';
import {
  FEEDBACK_STATUS_LABELS,
  FEEDBACK_STATUSES,
  FeedbackPeriod,
  NPS_SEGMENT_PLURALS,
  NPS_SEGMENTS,
  PERIOD_LABELS,
  splitByPeriod,
} from '@/utils/feedback';
import { FeedbackSummary } from '../_components/feedback/feedback-summary';
import { FeedbackTable } from '../_components/feedback/feedback-table';
import { FeedbackFilters, useFeedbackFilters } from '../_components/feedback/use-feedback-filters';
import { EmptyState, ErrorState, ListSkeleton, NoMatchesState, Pagination } from '../_components/shared/states';
import { FilterSelect, ResetFiltersButton, SearchInput, Toolbar } from '../_components/shared/toolbar';
import { PAGE_SIZE } from '../_components/shared/use-list-state';
import { PageHeader, pluralize } from '../_components/shared/ui';

const PREVIOUS_LABELS: Record<FeedbackPeriod, string> = {
  '30d': 'los 30 días anteriores',
  '90d': 'los 90 días anteriores',
  all: '',
};

export default function FeedbackPage() {
  const [period, setPeriod] = React.useState<FeedbackPeriod>('30d');
  const { data: feedback = [], isLoading, isError, refetch, isRefetching } = useGetFeedback();
  const { current, previous } = React.useMemo(() => splitByPeriod(feedback, period), [feedback, period]);
  const list = useFeedbackFilters(current);
  const { mutate: updateStatus, isPending, variables } = usePutFeedbackStatus();
  const pendingId = isPending && variables ? variables.id : null;

  const onStatusChange = (id: number, status: FeedbackStatus) => updateStatus({ id, status });

  const renderContent = () => {
    if (isLoading) return <ListSkeleton withThumbnail={false} />;
    if (isError) {
      return <ErrorState title="No se pudieron cargar las opiniones" onRetry={refetch} isRetrying={isRefetching} />;
    }
    if (feedback.length === 0) {
      return (
        <EmptyState
          title="Aún no hay opiniones"
          description="Aparecerán aquí cuando los clientes respondan la encuesta desde Perfil › Danos tu opinión en la app."
        />
      );
    }
    if (current.length === 0) {
      return (
        <EmptyState
          title="No hay opiniones en este período"
          description="Elige un período más largo para ver las respuestas anteriores."
        />
      );
    }
    if (list.filteredCount === 0) return <NoMatchesState onReset={list.resetFilters} />;
    return (
      <>
        <FeedbackTable items={list.pageItems} onStatusChange={onStatusChange} pendingId={pendingId} />
        <Pagination
          page={list.page}
          pageCount={list.pageCount}
          pageSize={PAGE_SIZE}
          total={list.filteredCount}
          onChange={list.setPage}
        />
      </>
    );
  };

  return (
    <div className="space-y-4 p-3 md:p-4">
      <PageHeader
        title="Opiniones"
        countLabel={
          !isLoading && !isError
            ? `${pluralize(feedback.length, 'respuesta', 'respuestas')} a la encuesta de la app`
            : null
        }
        action={
          <FilterSelect label="Período" value={period} onChange={(value) => setPeriod(value as FeedbackPeriod)}>
            {(Object.keys(PERIOD_LABELS) as FeedbackPeriod[]).map((key) => (
              <option key={key} value={key}>
                {PERIOD_LABELS[key]}
              </option>
            ))}
          </FilterSelect>
        }
      />

      {!isLoading && !isError && feedback.length > 0 ? (
        <FeedbackSummary current={current} previous={previous} previousLabel={PREVIOUS_LABELS[period]} />
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-surface shadow-sm">
        {current.length > 0 ? (
          <Toolbar>
            <SearchInput
              label="Buscar opiniones"
              placeholder="Buscar en comentarios o dispositivo"
              value={list.filters.search}
              onChange={(search) => list.updateFilters({ search })}
            />
            <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
              <FilterSelect
                label="Filtrar por segmento"
                value={list.filters.segment}
                onChange={(segment) => list.updateFilters({ segment: segment as FeedbackFilters['segment'] })}
              >
                <option value="all">Todas las notas</option>
                {NPS_SEGMENTS.map((segment) => (
                  <option key={segment} value={segment}>
                    {NPS_SEGMENT_PLURALS[segment]}
                  </option>
                ))}
              </FilterSelect>
              <FilterSelect
                label="Filtrar por seguimiento"
                value={list.filters.status}
                onChange={(status) => list.updateFilters({ status: status as FeedbackFilters['status'] })}
              >
                <option value="all">Todo el seguimiento</option>
                {FEEDBACK_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {FEEDBACK_STATUS_LABELS[status]}s
                  </option>
                ))}
              </FilterSelect>
              <FilterSelect
                label="Filtrar por comentario"
                value={list.filters.comment}
                onChange={(comment) => list.updateFilters({ comment: comment as FeedbackFilters['comment'] })}
              >
                <option value="all">Con y sin comentario</option>
                <option value="with">Con comentario</option>
                <option value="without">Sin comentario</option>
              </FilterSelect>
              <FilterSelect
                label="Ordenar por"
                value={list.filters.sort}
                onChange={(sort) => list.updateFilters({ sort: sort as FeedbackFilters['sort'] })}
              >
                <option value="recent">Más recientes</option>
                <option value="oldest">Más antiguas</option>
                <option value="lowest">Nota más baja</option>
                <option value="highest">Nota más alta</option>
              </FilterSelect>
              {list.hasActiveFilters ? <ResetFiltersButton onClick={list.resetFilters} /> : null}
            </div>
          </Toolbar>
        ) : null}
        {renderContent()}
      </section>
    </div>
  );
}
