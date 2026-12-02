import { Pet, PetSpecies } from '@/types/pets';
import { normalizeText } from '@/utils/format';
import { useListState } from '../shared/use-list-state';

export type PetFilters = {
  search: string;
  species: PetSpecies | 'all';
  sort: 'recent' | 'oldest' | 'name';
};

const DEFAULT_FILTERS: PetFilters = { search: '', species: 'all', sort: 'recent' };

const createdAt = (pet: Pet) => new Date(pet.created_at).getTime();

const compare: Record<PetFilters['sort'], (a: Pet, b: Pet) => number> = {
  recent: (a, b) => createdAt(b) - createdAt(a),
  oldest: (a, b) => createdAt(a) - createdAt(b),
  name: (a, b) => a.name.localeCompare(b.name, 'es'),
};

const filterAndSort = (pets: Pet[], filters: PetFilters) => {
  const search = normalizeText(filters.search);
  return pets
    .filter(
      (pet) =>
        (!search ||
          normalizeText(pet.name).includes(search) ||
          normalizeText(pet.breed).includes(search) ||
          normalizeText(pet.device_id).includes(search)) &&
        (filters.species === 'all' || pet.species === filters.species)
    )
    .sort(compare[filters.sort]);
};

export const usePetFilters = (pets: Pet[]) => useListState(pets, DEFAULT_FILTERS, filterAndSort);
