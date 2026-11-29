'use client';

import React from 'react';
import { useGetOrders } from '@/services/orders/useGetOrders';
import { Order } from '@/types/orders';
import { isActiveOrder, ORDER_STATUS_LABELS, ORDER_STATUSES } from '@/utils/orders';
import { OrderDrawer } from '../_components/orders/order-drawer';
import { OrdersTable } from '../_components/orders/orders-table';
import { OrderFilters, useOrderFilters } from '../_components/orders/use-order-filters';
import { EmptyState, ErrorState, ListSkeleton, NoMatchesState, Pagination } from '../_components/shared/states';
import { FilterSelect, ResetFiltersButton, SearchInput, Toolbar } from '../_components/shared/toolbar';
import { PAGE_SIZE } from '../_components/shared/use-list-state';
import { PageHeader, pluralize } from '../_components/shared/ui';

export default function OrdersPage() {
  const [openId, setOpenId] = React.useState<number | null>(null);
  const { data: orders = [], isLoading, isError, refetch, isRefetching } = useGetOrders();
  const list = useOrderFilters(orders);
  const closeDrawer = React.useCallback(() => setOpenId(null), []);
  // Looked up by id so the drawer always shows the latest data after a refetch.
  const openOrder = orders.find((order) => order.id === openId) ?? null;
  const activeCount = orders.filter(isActiveOrder).length;

  const renderContent = () => {
    if (isLoading) return <ListSkeleton withThumbnail={false} />;
    if (isError) {
      return <ErrorState title="No se pudieron cargar los pedidos" onRetry={refetch} isRetrying={isRefetching} />;
    }
    if (orders.length === 0) {
      return (
        <EmptyState
          title="Aún no hay pedidos"
          description="Los pedidos que se hagan desde la app aparecerán aquí."
        />
      );
    }
    if (list.filteredCount === 0) return <NoMatchesState onReset={list.resetFilters} />;
    return (
      <>
        <OrdersTable orders={list.pageItems} onOpen={(order: Order) => setOpenId(order.id)} />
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
        title="Pedidos"
        countLabel={
          !isLoading && !isError
            ? `${pluralize(orders.length, 'pedido', 'pedidos')} · ${pluralize(activeCount, 'en curso', 'en curso')}`
            : null
        }
      />

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-surface shadow-sm">
        {orders.length > 0 ? (
          <Toolbar>
            <SearchInput
              label="Buscar pedidos"
              placeholder="Buscar por número, cliente o producto"
              value={list.filters.search}
              onChange={(search) => list.updateFilters({ search })}
            />
            <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
              <FilterSelect
                label="Estado"
                value={list.filters.status}
                onChange={(status) => list.updateFilters({ status: status as OrderFilters['status'] })}
              >
                <option value="all">Todos los estados</option>
                <option value="active">En curso</option>
                {ORDER_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {ORDER_STATUS_LABELS[status]}
                  </option>
                ))}
              </FilterSelect>
              <FilterSelect
                label="Ordenar por"
                value={list.filters.sort}
                onChange={(sort) => list.updateFilters({ sort: sort as OrderFilters['sort'] })}
              >
                <option value="newest">Más recientes</option>
                <option value="oldest">Más antiguos</option>
                <option value="total_desc">Mayor total</option>
              </FilterSelect>
              {list.hasActiveFilters ? <ResetFiltersButton onClick={list.resetFilters} /> : null}
            </div>
          </Toolbar>
        ) : null}
        {renderContent()}
      </section>

      {openOrder ? <OrderDrawer key={openOrder.id} order={openOrder} onClose={closeDrawer} /> : null}
    </div>
  );
}
