import React from 'react';

export const PAGE_SIZE = 10;

/**
 * Client-side filters + pagination for a list screen. `filterAndSort` receives the
 * current filters and must return the visible items in order.
 */
export const useListState = <T, F extends object>(
  items: T[],
  defaultFilters: F,
  filterAndSort: (items: T[], filters: F) => T[]
) => {
  const [filters, setFilters] = React.useState<F>(defaultFilters);
  const [page, setPage] = React.useState(1);

  const filtered = React.useMemo(
    () => filterAndSort(items, filters),
    [items, filters, filterAndSort]
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const updateFilters = (patch: Partial<F>) => {
    setFilters((previous) => ({ ...previous, ...patch }));
    setPage(1);
  };

  const resetFilters = () => {
    setFilters(defaultFilters);
    setPage(1);
  };

  // Sorting alone does not count as an active filter.
  const hasActiveFilters = (Object.keys(defaultFilters) as (keyof F)[]).some(
    (key) => key !== 'sort' && filters[key] !== defaultFilters[key]
  );

  return {
    filters,
    updateFilters,
    resetFilters,
    hasActiveFilters,
    filteredCount: filtered.length,
    pageItems,
    page: currentPage,
    pageCount,
    setPage,
  };
};
