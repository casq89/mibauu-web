import { Order, OrderStatus } from '@/types/orders';
import { normalizeText } from '@/utils/format';
import { customerName, isActiveOrder } from '@/utils/orders';
import { useListState } from '../shared/use-list-state';

export type OrderFilters = {
  search: string;
  /** 'active' = still being handled (pending, confirmed, shipped). */
  status: 'all' | 'active' | OrderStatus;
  sort: 'newest' | 'oldest' | 'total_desc';
};

const DEFAULT_FILTERS: OrderFilters = { search: '', status: 'all', sort: 'newest' };

const time = (order: Order) => new Date(order.created_at).getTime();

const comparators: Record<OrderFilters['sort'], (a: Order, b: Order) => number> = {
  newest: (a, b) => time(b) - time(a) || b.id - a.id,
  oldest: (a, b) => time(a) - time(b) || a.id - b.id,
  total_desc: (a, b) => b.total - a.total,
};

const matchesStatus = (order: Order, status: OrderFilters['status']) =>
  status === 'all' || (status === 'active' ? isActiveOrder(order) : order.status === status);

/** Searches the order number ("12" or "#12"), customer data and product names. */
const matchesSearch = (order: Order, search: string) => {
  if (!search) return true;
  if (search.replace(/^#/, '') === String(order.id)) return true;
  const haystack = [
    customerName(order),
    order.email,
    order.phone,
    order.city,
    ...order.items.map((item) => item.product_name),
  ].join(' ');
  return normalizeText(haystack).includes(search);
};

const filterAndSort = (orders: Order[], filters: OrderFilters) => {
  const search = normalizeText(filters.search.trim());
  return orders
    .filter((order) => matchesStatus(order, filters.status) && matchesSearch(order, search))
    .sort(comparators[filters.sort]);
};

export const useOrderFilters = (orders: Order[]) => useListState(orders, DEFAULT_FILTERS, filterAndSort);
