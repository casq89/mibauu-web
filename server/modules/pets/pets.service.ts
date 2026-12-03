import 'server-only';
import { withTransaction } from '@/server/db/pool';
import { conflict, notFound } from '@/server/http/errors';
import type { WithCustomer } from '@/server/modules/customers/customers.schemas';
import { petsRepository } from './pets.repository';
import { MAX_PETS_PER_DEVICE, type PetInput } from './pets.schemas';

// A pet of another device answers 404, the same as an id that does not exist, so the
// API does not reveal which ids are taken.
const PET_NOT_FOUND = 'Pet not found';

export const petsService = {
  list: () => petsRepository.findAll(),

  listForDevice: (deviceId: string) => petsRepository.findByDevice(deviceId),

  create: (input: WithCustomer<PetInput>) =>
    withTransaction(async (tx) => {
      await petsRepository.lockDevice(tx, input.device_id);
      if ((await petsRepository.countByDevice(tx, input.device_id)) >= MAX_PETS_PER_DEVICE) {
        throw conflict(`A device can have at most ${MAX_PETS_PER_DEVICE} pets`);
      }
      return petsRepository.insert(tx, input);
    }),

  update: async (id: number, input: PetInput) => {
    const rows = await petsRepository.update(id, input);
    if (rows.length === 0) throw notFound(PET_NOT_FOUND);
    return rows;
  },

  remove: async (id: number, deviceId: string) => {
    const rows = await petsRepository.remove(id, deviceId);
    if (rows.length === 0) throw notFound(PET_NOT_FOUND);
    return rows;
  },
};
