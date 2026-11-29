import 'server-only';
import { badRequest, notFound } from '@/server/http/errors';
import { removeImageQuietly, storeImage, toPublicImageUrl } from '@/server/storage';
import { offersRepository } from './offers.repository';
import type { OfferInput } from './offers.schemas';

// Single-record reads and writes return arrays to keep the legacy contract.
// The DB stores image keys; responses always carry the public URL.
const withImageUrls = async <T extends { image: string | null }>(rows: Promise<T[]>) =>
  (await rows).map((row) => ({ ...row, image: toPublicImageUrl(row.image) }));

const getImageOrFail = async (id: number) => {
  const offer = await offersRepository.findImage(id);
  if (!offer) throw notFound(`Offer id: ${id} does not exist`);
  return offer.image;
};

export const offersService = {
  list: () => withImageUrls(offersRepository.findAll()),
  listEnabled: () => withImageUrls(offersRepository.findAll({ onlyEnabled: true })),
  getById: (id: number) => withImageUrls(offersRepository.findById(id)),

  create: async (input: OfferInput, image: File | null) => {
    if (!image) throw badRequest('image: is required');

    const imageKey = await storeImage(image);
    try {
      return await withImageUrls(offersRepository.insert({ ...input, image: imageKey }));
    } catch (error) {
      await removeImageQuietly(imageKey);
      throw error;
    }
  },

  update: async (id: number, input: OfferInput, image: File | null) => {
    const previousImage = await getImageOrFail(id);
    const newImage = image ? await storeImage(image) : undefined;

    try {
      const rows = await withImageUrls(
        offersRepository.update(id, { ...input, image: newImage })
      );
      if (newImage) await removeImageQuietly(previousImage);
      return rows;
    } catch (error) {
      await removeImageQuietly(newImage);
      throw error;
    }
  },

  remove: async (id: number) => {
    const image = await getImageOrFail(id);
    await offersRepository.delete(id);
    await removeImageQuietly(image);
    return { success: true };
  },
};
