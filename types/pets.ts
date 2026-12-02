export type PetSpecies = 'dog' | 'cat' | 'other';

export type Pet = {
  id: number;
  device_id: string;
  name: string;
  species: PetSpecies;
  breed: string;
  /** null = unknown, 0 = less than a year. */
  age_years: number | null;
  created_at: string;
  updated_at: string;
};
