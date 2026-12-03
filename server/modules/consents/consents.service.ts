import 'server-only';
import { consentsRepository } from './consents.repository';
import type { WithCustomer } from '@/server/modules/customers/customers.schemas';
import type { UpsertConsentInput } from './consents.schemas';

export const consentsService = {
  list: () => consentsRepository.findAll(),
  getById: (id: number) => consentsRepository.findById(id),
  upsert: (input: WithCustomer<UpsertConsentInput>) => consentsRepository.upsert(input),
};
