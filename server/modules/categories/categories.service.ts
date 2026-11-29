import 'server-only';
import { badRequest, notFound } from '@/server/http/errors';
import { removeImageQuietly, storeImage, toPublicImageUrl } from '@/server/storage';
import { categoriesRepository } from './categories.repository';
import type { CreateCategoryInput, UpdateCategoryInput } from './categories.schemas';

// Single-record reads and writes return arrays to keep the legacy contract.
// The DB stores image keys; responses always carry the public URL.
const withImageUrls = async <T extends { image: string | null }>(rows: Promise<T[]>) =>
  (await rows).map((row) => ({ ...row, image: toPublicImageUrl(row.image) }));

const getImageOrFail = async (id: number) => {
  const category = await categoriesRepository.findImage(id);
  if (!category) throw notFound(`Category id: ${id} does not exist`);
  return category.image;
};

export const categoriesService = {
  list: () => withImageUrls(categoriesRepository.findAll()),
  getById: (id: number) => withImageUrls(categoriesRepository.findById(id)),

  listEnabled: () => withImageUrls(categoriesRepository.findAll({ onlyEnabled: true })),
  getEnabledById: (id: number) =>
    withImageUrls(categoriesRepository.findById(id, { onlyEnabled: true })),

  create: async (input: CreateCategoryInput, image: File | null) => {
    if (!image) throw badRequest('image: is required');

    const imageKey = await storeImage(image);
    try {
      return await withImageUrls(categoriesRepository.insert({ ...input, image: imageKey }));
    } catch (error) {
      await removeImageQuietly(imageKey);
      throw error;
    }
  },

  /** Partial update; a new image replaces (and deletes) the previous one. */
  update: async (id: number, patch: UpdateCategoryInput, image: File | null) => {
    const hasFields = Object.values(patch).some((value) => value !== undefined);
    if (!hasFields && !image) throw badRequest('At least one field is required');

    const previousImage = await getImageOrFail(id);
    const newImage = image ? await storeImage(image) : undefined;

    try {
      const rows = await withImageUrls(
        categoriesRepository.update(id, { ...patch, image: newImage })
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
    // Products keep existing: the FK sets their category_id to NULL.
    await categoriesRepository.delete(id);
    await removeImageQuietly(image);
    return { success: true };
  },
};
