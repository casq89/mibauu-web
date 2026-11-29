'use client';

import React from 'react';
import { useGetCategories } from '@/services/categories/useGetCategories';
import { useGetProducts } from '@/services/products/useGetProducts';
import { Product } from '@/types/products';
import { getSelectOptions } from '@/utils/categories';
import { ProductFormDrawer } from './_components/products/product-form-drawer';
import { ProductsTable } from './_components/products/products-table';
import { ProductsToolbar } from './_components/products/products-toolbar';
import { useProductFilters } from './_components/products/use-product-filters';
import {
  EmptyState,
  ErrorState,
  ListSkeleton,
  NoMatchesState,
  Pagination,
} from './_components/shared/states';
import { PAGE_SIZE } from './_components/shared/use-list-state';
import { PageHeader, pluralize, PrimaryButton } from './_components/shared/ui';

/** null = closed, 'new' = create, otherwise the product being edited. */
type DrawerState = null | 'new' | Product;

export default function ProductsPage() {
  const [drawer, setDrawer] = React.useState<DrawerState>(null);
  const { data: products = [], isLoading, isError, refetch, isRefetching } = useGetProducts();
  const { data: categories = [] } = useGetCategories();
  const categoryOptions = React.useMemo(() => getSelectOptions(categories), [categories]);
  const list = useProductFilters(products);
  const closeDrawer = React.useCallback(() => setDrawer(null), []);

  const createButton = <PrimaryButton label="Crear producto" onClick={() => setDrawer('new')} />;

  const renderContent = () => {
    if (isLoading) return <ListSkeleton />;
    if (isError) {
      return (
        <ErrorState title="No se pudieron cargar los productos" onRetry={refetch} isRetrying={isRefetching} />
      );
    }
    if (products.length === 0) {
      return (
        <EmptyState
          title="Aún no hay productos"
          description="Crea el primer producto para que aparezca en la app."
          action={createButton}
        />
      );
    }
    if (list.filteredCount === 0) return <NoMatchesState onReset={list.resetFilters} />;
    return (
      <>
        <ProductsTable products={list.pageItems} onEdit={setDrawer} />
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
        title="Productos"
        countLabel={!isLoading && !isError ? pluralize(products.length, 'producto', 'productos') : null}
        action={createButton}
      />

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-surface shadow-sm">
        {products.length > 0 ? (
          <ProductsToolbar
            filters={list.filters}
            categories={categoryOptions}
            onChange={list.updateFilters}
            onReset={list.resetFilters}
            hasActiveFilters={list.hasActiveFilters}
          />
        ) : null}
        {renderContent()}
      </section>

      {drawer ? (
        <ProductFormDrawer
          key={drawer === 'new' ? 'new' : drawer.id}
          product={drawer === 'new' ? null : drawer}
          categories={categoryOptions}
          onClose={closeDrawer}
        />
      ) : null}
    </div>
  );
}
