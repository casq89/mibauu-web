'use client';

import React from 'react';
import { useGetPets } from '@/services/pets/useGetPets';
import { PET_SPECIES, PET_SPECIES_PLURALS } from '@/utils/pets';
import { PetsSummary, PetsTable } from '../_components/pets/pets-table';
import { PetFilters, usePetFilters } from '../_components/pets/use-pet-filters';
import { EmptyState, ErrorState, ListSkeleton, NoMatchesState, Pagination } from '../_components/shared/states';
import { FilterSelect, ResetFiltersButton, SearchInput, Toolbar } from '../_components/shared/toolbar';
import { PAGE_SIZE } from '../_components/shared/use-list-state';
import { PageHeader, pluralize } from '../_components/shared/ui';

export default function PetsPage() {
  const { data: pets = [], isLoading, isError, refetch, isRefetching } = useGetPets();
  const list = usePetFilters(pets);

  const renderContent = () => {
    if (isLoading) return <ListSkeleton withThumbnail={false} />;
    if (isError) {
      return <ErrorState title="No se pudieron cargar las mascotas" onRetry={refetch} isRetrying={isRefetching} />;
    }
    if (pets.length === 0) {
      return (
        <EmptyState
          title="Aún no hay mascotas"
          description="Aparecerán aquí cuando los clientes las registren desde Perfil › Mis Mascotas en la app."
        />
      );
    }
    if (list.filteredCount === 0) return <NoMatchesState onReset={list.resetFilters} />;
    return (
      <>
        <PetsTable pets={list.pageItems} />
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
        title="Mascotas"
        countLabel={
          !isLoading && !isError
            ? `${pluralize(pets.length, 'mascota registrada', 'mascotas registradas')} desde la app`
            : null
        }
      />

      {!isLoading && !isError && pets.length > 0 ? <PetsSummary pets={pets} /> : null}

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-surface shadow-sm">
        {pets.length > 0 ? (
          <Toolbar>
            <SearchInput
              label="Buscar mascotas"
              placeholder="Buscar por nombre, raza o dispositivo"
              value={list.filters.search}
              onChange={(search) => list.updateFilters({ search })}
            />
            <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
              <FilterSelect
                label="Filtrar por especie"
                value={list.filters.species}
                onChange={(species) => list.updateFilters({ species: species as PetFilters['species'] })}
              >
                <option value="all">Todas las especies</option>
                {PET_SPECIES.map((species) => (
                  <option key={species} value={species}>
                    {PET_SPECIES_PLURALS[species]}
                  </option>
                ))}
              </FilterSelect>
              <FilterSelect
                label="Ordenar por"
                value={list.filters.sort}
                onChange={(sort) => list.updateFilters({ sort: sort as PetFilters['sort'] })}
              >
                <option value="recent">Más recientes</option>
                <option value="oldest">Más antiguas</option>
                <option value="name">Nombre (A–Z)</option>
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
