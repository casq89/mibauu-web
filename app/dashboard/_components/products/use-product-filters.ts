import { Product } from '@/types/products';
import { normalizeText } from '@/utils/format';
import { finalPrice, LOW_STOCK_THRESHOLD } from '@/utils/products';
import { matchesStatus, StatusFilter } from '../shared/toolbar';
import { useListState } from '../shared/use-list-state';

export type ProductFilters = {
  search: string;
  /** '' = all, 'none' = without category, otherwise a category id. */
  category: string;
  status: StatusFilter;
  stock: 'all' | 'promotion' | 'out_of_stock' | 'low_stock';
  sort: 'name' | 'price_asc' | 'price_desc' | 'stock_asc';
};

const DEFAULT_FILTERS: ProductFilters = {
  search: '',
  category: '',
  status: 'all',
  stock: 'all',
  sort: 'name',
};

const matchesStock = (product: Product, stock: ProductFilters['stock']) => {
  switch (stock) {
    case 'promotion':
      return product.promotion;
    case 'out_of_stock':
      return product.stock === 0;
    case 'low_stock':
      return product.stock > 0 && product.stock <= LOW_STOCK_THRESHOLD;
    default:
      return true;
  }
};

const matchesCategory = (product: Product, category: string) => {
  if (!category) return true;
  if (category === 'none') return product.category_id == null;
  return String(product.category_id) === category;
};

const comparators: Record<ProductFilters['sort'], (a: Product, b: Product) => number> = {
  name: (a, b) => a.name.localeCompare(b.name, 'es'),
  price_asc: (a, b) => finalPrice(a) - finalPrice(b),
  price_desc: (a, b) => finalPrice(b) - finalPrice(a),
  stock_asc: (a, b) => a.stock - b.stock,
};

const filterAndSort = (products: Product[], filters: ProductFilters) => {
  const search = normalizeText(filters.search);
  return products
    .filter(
      (product) =>
        (!search || normalizeText(`${product.name} ${product.code}`).includes(search)) &&
        matchesCategory(product, filters.category) &&
        matchesStatus(product.enable, filters.status) &&
        matchesStock(product, filters.stock)
    )
    .sort(comparators[filters.sort]);
};

export const useProductFilters = (products: Product[]) =>
  useListState(products, DEFAULT_FILTERS, filterAndSort);
