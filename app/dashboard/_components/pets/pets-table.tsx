'use client';

import React from 'react';
import { Pet, PetSpecies } from '@/types/pets';
import { formatDateTime } from '@/utils/format';
import { formatPetAge, PET_SPECIES, PET_SPECIES_LABELS, PET_SPECIES_PLURALS } from '@/utils/pets';
import { formatPercent } from '@/utils/metrics';
import { Badge, BadgeTone, pluralize } from '../shared/ui';

const SPECIES_TONES: Record<PetSpecies, BadgeTone> = {
  dog: 'amber',
  cat: 'violet',
  other: 'gray',
};

const SpeciesBadge = ({ species }: { species: PetSpecies }) => (
  <Badge tone={SPECIES_TONES[species]}>{PET_SPECIES_LABELS[species]}</Badge>
);

const Details = ({ pet }: { pet: Pet }) => {
  const parts = [pet.breed, formatPetAge(pet.age_years)].filter(Boolean);
  return parts.length ? (
    <span className="text-gray-700">{parts.join(' · ')}</span>
  ) : (
    <span className="italic text-gray-400">Sin raza ni edad</span>
  );
};

const DeviceId = ({ value }: { value: string }) => (
  <code className="block max-w-[14rem] truncate rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-700" title={value}>
    {value}
  </code>
);

export const PetsTable = ({ pets }: { pets: Pet[] }) => (
  <>
    <div className="hidden overflow-x-auto md:block">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
          <tr>
            <th scope="col" className="py-3 pl-4 pr-3">Mascota</th>
            <th scope="col" className="px-3 py-3">Especie</th>
            <th scope="col" className="px-3 py-3">Raza y edad</th>
            <th scope="col" className="px-3 py-3">Dispositivo</th>
            <th scope="col" className="py-3 pl-3 pr-4 text-right">Registrada</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-surface">
          {pets.map((pet) => (
            <tr key={pet.id} className="hover:bg-gray-50">
              <td className="py-3 pl-4 pr-3 font-medium text-gray-900">{pet.name}</td>
              <td className="px-3 py-3">
                <SpeciesBadge species={pet.species} />
              </td>
              <td className="px-3 py-3 text-sm">
                <Details pet={pet} />
              </td>
              <td className="px-3 py-3">
                <DeviceId value={pet.device_id} />
              </td>
              <td className="whitespace-nowrap py-3 pl-3 pr-4 text-right text-sm text-gray-600">
                {formatDateTime(pet.created_at)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <ul className="divide-y divide-gray-100 md:hidden">
      {pets.map((pet) => (
        <li key={pet.id} className="space-y-2 p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="font-medium text-gray-900">{pet.name}</p>
            <SpeciesBadge species={pet.species} />
          </div>
          <p className="text-sm">
            <Details pet={pet} />
          </p>
          <DeviceId value={pet.device_id} />
          <p className="text-xs text-gray-500">Registrada {formatDateTime(pet.created_at)}</p>
        </li>
      ))}
    </ul>
  </>
);

/** Total, devices with pets and the share of each species. */
export const PetsSummary = ({ pets }: { pets: Pet[] }) => {
  const devices = new Set(pets.map((pet) => pet.device_id)).size;
  const count = (species: PetSpecies) => pets.filter((pet) => pet.species === species).length;
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <div className="rounded-2xl border border-gray-200 bg-surface p-4 shadow-sm">
        <p className="text-sm text-gray-500">Mascotas</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums text-gray-900">{pets.length}</p>
        <p className="mt-1 text-xs text-gray-500">
          De {pluralize(devices, 'dispositivo', 'dispositivos')}
        </p>
      </div>
      {PET_SPECIES.map((species) => (
        <div key={species} className="rounded-2xl border border-gray-200 bg-surface p-4 shadow-sm">
          <p className="text-sm text-gray-500">{PET_SPECIES_PLURALS[species]}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-gray-900">{count(species)}</p>
          <p className="mt-1 text-xs text-gray-500">
            {pets.length ? `${formatPercent(count(species) / pets.length)} del total` : '—'}
          </p>
        </div>
      ))}
    </div>
  );
};
