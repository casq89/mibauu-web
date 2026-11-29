import { Offer } from '@/types/Offers';
import { normalizeText } from '@/utils/format';
import { matchesStatus, StatusFilter } from '../shared/toolbar';
import { useListState } from '../shared/use-list-state';

export type OfferFilters = {
  search: string;
  status: StatusFilter;
  sort: 'name' | 'price_asc' | 'price_desc';
};

const DEFAULT_FILTERS: OfferFilters = { search: '', status: 'all', sort: 'name' };

const comparators: Record<OfferFilters['sort'], (a: Offer, b: Offer) => number> = {
  name: (a, b) => a.name.localeCompare(b.name, 'es'),
  price_asc: (a, b) => a.price - b.price,
  price_desc: (a, b) => b.price - a.price,
};

const filterAndSort = (offers: Offer[], filters: OfferFilters) => {
  const search = normalizeText(filters.search);
  return offers
    .filter(
      (offer) =>
        (!search || normalizeText(`${offer.name} ${offer.description}`).includes(search)) &&
        matchesStatus(offer.enable, filters.status)
    )
    .sort(comparators[filters.sort]);
};

export const useOfferFilters = (offers: Offer[]) =>
  useListState(offers, DEFAULT_FILTERS, filterAndSort);
