import 'server-only';
import { consentsRepository } from './consents.repository';
import type { UpsertConsentInput } from './consents.schemas';

export const consentsService = {
  list: () => consentsRepository.findAll(),
  getById: (id: number) => consentsRepository.findById(id),
  getByDeviceId: (deviceId: string) => consentsRepository.findByDeviceId(deviceId),
  upsert: (input: UpsertConsentInput) => consentsRepository.upsert(input),
};
