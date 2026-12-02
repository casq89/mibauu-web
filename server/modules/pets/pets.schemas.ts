import { z } from 'zod';

export const PET_SPECIES = ['dog', 'cat', 'other'] as const;
export type PetSpecies = (typeof PET_SPECIES)[number];

export const MAX_PETS_PER_DEVICE = 20;

const text = (max: number) =>
  z.string().trim().max(max, `must be at most ${max} characters`);
const requiredText = (max: number) => text(max).min(1, 'is required');

const deviceId = requiredText(100);

/** Body of POST /api/mobile/pets and PUT /api/mobile/pets/:id (full replace). */
export const petInputSchema = z.object({
  device_id: deviceId,
  name: requiredText(50),
  species: z.enum(PET_SPECIES),
  breed: text(60).default(''),
  // null = unknown, 0 = less than a year.
  age_years: z.number().int().min(0, 'must be between 0 and 40').max(40, 'must be between 0 and 40').nullable().default(null),
});

/** Query of GET /api/mobile/pets and DELETE /api/mobile/pets/:id. */
export const petDeviceQuerySchema = z.object({ device_id: deviceId });

export type PetInput = z.infer<typeof petInputSchema>;
