import { PetSpecies } from '@/types/pets';

export const PET_SPECIES: PetSpecies[] = ['dog', 'cat', 'other'];

export const PET_SPECIES_LABELS: Record<PetSpecies, string> = {
  dog: 'Perro',
  cat: 'Gato',
  other: 'Otra',
};

export const PET_SPECIES_PLURALS: Record<PetSpecies, string> = {
  dog: 'Perros',
  cat: 'Gatos',
  other: 'Otras especies',
};

/** Same wording as the mobile app: "Menos de 1 año", "1 año", "3 años"; null = "". */
export const formatPetAge = (ageYears: number | null) => {
  if (ageYears === null) return '';
  if (ageYears === 0) return 'Menos de 1 año';
  return ageYears === 1 ? '1 año' : `${ageYears} años`;
};
