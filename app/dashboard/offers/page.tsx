'use client';

import React from 'react';
import { useGetOffers } from '@/services/offers/useGetOffers';
import { Offer } from '@/types/Offers';
import { OfferFormDrawer } from '../_components/offers/offer-form-drawer';
import { OffersTable } from '../_components/offers/offers-table';
import { OfferFilters, useOfferFilters } from '../_components/offers/use-offer-filters';
import {
  EmptyState,
  ErrorState,
  ListSkeleton,
  NoMatchesState,
  Pagination,
} from '../_components/shared/states';
import {
  FilterSelect,
  ResetFiltersButton,
  SearchInput,
  StatusSelect,
  Toolbar,
} from '../_components/shared/toolbar';
import { PAGE_SIZE } from '../_components/shared/use-list-state';
import { PageHeader, pluralize, PrimaryButton } from '../_components/shared/ui';

/** null = closed, 'new' = create, otherwise the offer being edited. */
type DrawerState = null | 'new' | Offer;

export default function OffersPage() {
  const [drawer, setDrawer] = React.useState<DrawerState>(null);
  const { data: offers = [], isLoading, isError, refetch, isRefetching } = useGetOffers();
  const list = useOfferFilters(offers);
  const closeDrawer = React.useCallback(() => setDrawer(null), []);
  const createButton = <PrimaryButton label="Crear promoción" onClick={() => setDrawer('new')} />;

  const renderContent = () => {
    if (isLoading) return <ListSkeleton />;
    if (isError) {
      return <ErrorState title="No se pudieron cargar las promociones" onRetry={refetch} isRetrying={isRefetching} />;
    }
    if (offers.length === 0) {
      return (
        <EmptyState
          title="Aún no hay promociones"
          description="Crea una promoción para mostrarla como banner en la app."
          action={createButton}
        />
      );
    }
    if (list.filteredCount === 0) return <NoMatchesState onReset={list.resetFilters} />;
    return (
      <>
        <OffersTable offers={list.pageItems} onEdit={setDrawer} />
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
        title="Promociones"
        countLabel={!isLoading && !isError ? pluralize(offers.length, 'promoción', 'promociones') : null}
        action={createButton}
      />

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-surface shadow-sm">
        {offers.length > 0 ? (
          <Toolbar>
            <SearchInput
              label="Buscar promociones"
              placeholder="Buscar por nombre o descripción"
              value={list.filters.search}
              onChange={(search) => list.updateFilters({ search })}
            />
            <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
              <StatusSelect value={list.filters.status} onChange={(status) => list.updateFilters({ status })} />
              <FilterSelect
                label="Ordenar por"
                value={list.filters.sort}
                onChange={(sort) => list.updateFilters({ sort: sort as OfferFilters['sort'] })}
              >
                <option value="name">Orden: nombre</option>
                <option value="price_asc">Precio: menor a mayor</option>
                <option value="price_desc">Precio: mayor a menor</option>
              </FilterSelect>
              {list.hasActiveFilters ? <ResetFiltersButton onClick={list.resetFilters} /> : null}
            </div>
          </Toolbar>
        ) : null}
        {renderContent()}
      </section>

      {drawer ? (
        <OfferFormDrawer
          key={drawer === 'new' ? 'new' : drawer.id}
          offer={drawer === 'new' ? null : drawer}
          onClose={closeDrawer}
        />
      ) : null}
    </div>
  );
}
