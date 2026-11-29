'use client';

import React from 'react';
import { useGetCategories } from '@/services/categories/useGetCategories';
import { useGetProducts } from '@/services/products/useGetProducts';
import { CategoriesTable } from '../_components/categories/categories-table';
import { CategoryFormDrawer } from '../_components/categories/category-form-drawer';
import { CategoryRow, useCategoryFilters } from '../_components/categories/use-category-filters';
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

/** null = closed, 'new' = create, otherwise the category being edited. */
type DrawerState = null | 'new' | CategoryRow;

export default function CategoriesPage() {
  const [drawer, setDrawer] = React.useState<DrawerState>(null);
  const { data: categories = [], isLoading, isError, refetch, isRefetching } = useGetCategories();
  const { data: products, isSuccess: hasProducts } = useGetProducts();

  const rows = React.useMemo<CategoryRow[]>(() => {
    const counts = new Map<number, number>();
    for (const product of products ?? []) {
      if (product.category_id != null) {
        counts.set(product.category_id, (counts.get(product.category_id) ?? 0) + 1);
      }
    }
    return categories.map((category) => ({
      ...category,
      productCount: hasProducts ? (counts.get(category.id) ?? 0) : null,
    }));
  }, [categories, products, hasProducts]);

  const list = useCategoryFilters(rows);
  const closeDrawer = React.useCallback(() => setDrawer(null), []);
  const createButton = <PrimaryButton label="Crear categoría" onClick={() => setDrawer('new')} />;

  const renderContent = () => {
    if (isLoading) return <ListSkeleton />;
    if (isError) {
      return <ErrorState title="No se pudieron cargar las categorías" onRetry={refetch} isRetrying={isRefetching} />;
    }
    if (categories.length === 0) {
      return (
        <EmptyState
          title="Aún no hay categorías"
          description="Crea categorías para organizar los productos en la app."
          action={createButton}
        />
      );
    }
    if (list.filteredCount === 0) return <NoMatchesState onReset={list.resetFilters} />;
    return (
      <>
        <CategoriesTable categories={list.pageItems} onEdit={setDrawer} />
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
        title="Categorías"
        countLabel={!isLoading && !isError ? pluralize(categories.length, 'categoría', 'categorías') : null}
        action={createButton}
      />

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-surface shadow-sm">
        {categories.length > 0 ? (
          <Toolbar>
            <SearchInput
              label="Buscar categorías"
              placeholder="Buscar por nombre o descripción"
              value={list.filters.search}
              onChange={(search) => list.updateFilters({ search })}
            />
            <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
              <StatusSelect value={list.filters.status} onChange={(status) => list.updateFilters({ status })} />
              <FilterSelect
                label="Ordenar por"
                value={list.filters.sort}
                onChange={(sort) => list.updateFilters({ sort: sort as 'name' | 'products_desc' })}
              >
                <option value="name">Orden: nombre</option>
                <option value="products_desc">Más productos</option>
              </FilterSelect>
              {list.hasActiveFilters ? <ResetFiltersButton onClick={list.resetFilters} /> : null}
            </div>
          </Toolbar>
        ) : null}
        {renderContent()}
      </section>

      {drawer ? (
        <CategoryFormDrawer
          key={drawer === 'new' ? 'new' : drawer.id}
          category={drawer === 'new' ? null : drawer}
          onClose={closeDrawer}
        />
      ) : null}
    </div>
  );
}
