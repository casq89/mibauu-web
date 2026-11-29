'use client';

import React from 'react';
import { useGetConsents } from '@/services/consents/useGetConsents';
import { ConsentSummary, ConsentsTable } from '../_components/consents/consents-table';
import {
  ConsentFilters,
  optionFilterValue,
  summarizeOptions,
  useConsentFilters,
} from '../_components/consents/use-consent-filters';
import {
  EmptyState,
  ErrorState,
  ListSkeleton,
  NoMatchesState,
  Pagination,
} from '../_components/shared/states';
import { FilterSelect, ResetFiltersButton, SearchInput, Toolbar } from '../_components/shared/toolbar';
import { PAGE_SIZE } from '../_components/shared/use-list-state';
import { PageHeader, pluralize } from '../_components/shared/ui';

export default function ConsentsPage() {
  const { data: consents = [], isLoading, isError, refetch, isRefetching } = useGetConsents();
  const summary = React.useMemo(() => summarizeOptions(consents), [consents]);
  const list = useConsentFilters(consents);

  const renderContent = () => {
    if (isLoading) return <ListSkeleton withThumbnail={false} />;
    if (isError) {
      return <ErrorState title="No se pudieron cargar los consentimientos" onRetry={refetch} isRetrying={isRefetching} />;
    }
    if (consents.length === 0) {
      return (
        <EmptyState
          title="Aún no hay consentimientos"
          description="Aparecerán aquí cuando los usuarios acepten o rechacen las opciones desde la app."
        />
      );
    }
    if (list.filteredCount === 0) return <NoMatchesState onReset={list.resetFilters} />;
    return (
      <>
        <ConsentsTable consents={list.pageItems} />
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
        title="Consentimientos"
        countLabel={
          !isLoading && !isError
            ? `${pluralize(consents.length, 'dispositivo registrado', 'dispositivos registrados')} desde la app`
            : null
        }
      />

      {!isLoading && !isError ? <ConsentSummary summary={summary} /> : null}

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-surface shadow-sm">
        {consents.length > 0 ? (
          <Toolbar>
            <SearchInput
              label="Buscar dispositivos"
              placeholder="Buscar por ID de dispositivo"
              value={list.filters.search}
              onChange={(search) => list.updateFilters({ search })}
            />
            <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
              <FilterSelect
                label="Filtrar por consentimiento"
                value={list.filters.option}
                onChange={(option) => list.updateFilters({ option })}
              >
                <option value="">Todos los consentimientos</option>
                {summary.map(({ name }) => (
                  <React.Fragment key={name}>
                    <option value={optionFilterValue(name, true)}>{name}: aceptado</option>
                    <option value={optionFilterValue(name, false)}>{name}: rechazado</option>
                  </React.Fragment>
                ))}
              </FilterSelect>
              <FilterSelect
                label="Ordenar por"
                value={list.filters.sort}
                onChange={(sort) => list.updateFilters({ sort: sort as ConsentFilters['sort'] })}
              >
                <option value="recent">Más recientes</option>
                <option value="oldest">Más antiguos</option>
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
