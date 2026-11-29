import { Category } from '@/types/categories';
import { normalizeText } from '@/utils/format';
import { matchesStatus, StatusFilter } from '../shared/toolbar';
import { useListState } from '../shared/use-list-state';

/** Category plus how many products use it (null while products are unavailable). */
export type CategoryRow = Category & { productCount: number | null };

export type CategoryFilters = {
  search: string;
  status: StatusFilter;
  sort: 'name' | 'products_desc';
};

const DEFAULT_FILTERS: CategoryFilters = { search: '', status: 'all', sort: 'name' };

const comparators: Record<CategoryFilters['sort'], (a: CategoryRow, b: CategoryRow) => number> = {
  name: (a, b) => a.name.localeCompare(b.name, 'es'),
  products_desc: (a, b) => (b.productCount ?? 0) - (a.productCount ?? 0),
};

const filterAndSort = (categories: CategoryRow[], filters: CategoryFilters) => {
  const search = normalizeText(filters.search);
  return categories
    .filter(
      (category) =>
        (!search || normalizeText(`${category.name} ${category.description}`).includes(search)) &&
        matchesStatus(category.enable, filters.status)
    )
    .sort(comparators[filters.sort]);
};

export const useCategoryFilters = (categories: CategoryRow[]) =>
  useListState(categories, DEFAULT_FILTERS, filterAndSort);
