import 'server-only';
import { badRequest, notFound } from '@/server/http/errors';
import { removeImageQuietly, storeImage, toPublicImageUrl } from '@/server/storage';
import { productsRepository } from './products.repository';
import type {
  CreateProductInput,
  MobileProductsQuery,
  UpdateProductInput,
} from './products.schemas';

// Single-record reads and writes return arrays to keep the legacy contract.
// The DB stores image keys; responses always carry the public URL.
const withImageUrls = async <T extends { imagen_url: string | null }>(rows: Promise<T[]>) =>
  (await rows).map((row) => ({ ...row, imagen_url: toPublicImageUrl(row.imagen_url) }));

const getImageKeyOrFail = async (id: number) => {
  const product = await productsRepository.findImageUrl(id);
  if (!product) throw notFound(`Product id: ${id} does not exist`);
  return product.imagen_url;
};

export const productsService = {
  list: () => withImageUrls(productsRepository.findAll()),
  getById: (id: number) => withImageUrls(productsRepository.findById(id)),

  listAvailable: (filters: MobileProductsQuery) =>
    withImageUrls(productsRepository.findAvailable(filters)),
  getAvailableById: (id: number) =>
    withImageUrls(productsRepository.findAvailableById(id)),

  create: async (input: CreateProductInput, image: File | null) => {
    if (!image) throw badRequest('image: is required');

    const imageKey = await storeImage(image);
    try {
      return await withImageUrls(
        productsRepository.insert({ ...input, imagen_url: imageKey })
      );
    } catch (error) {
      await removeImageQuietly(imageKey);
      throw error;
    }
  },

  update: async (id: number, input: UpdateProductInput, image: File | null) => {
    const previousImageKey = await getImageKeyOrFail(id);
    const newImageKey = image ? await storeImage(image) : undefined;

    try {
      const rows = await withImageUrls(
        productsRepository.update(id, { ...input, imagen_url: newImageKey })
      );
      if (newImageKey) await removeImageQuietly(previousImageKey);
      return rows;
    } catch (error) {
      await removeImageQuietly(newImageKey);
      throw error;
    }
  },

  remove: async (id: number) => {
    const imageKey = await getImageKeyOrFail(id);
    await productsRepository.delete(id);
    await removeImageQuietly(imageKey);
    return { success: true };
  },

  decrementStock: async (id: number, quantity: number) => {
    const rows = await withImageUrls(productsRepository.decrementStock(id, quantity));
    if (rows.length) return rows;

    if (!(await productsRepository.findImageUrl(id))) {
      throw notFound(`Product id: ${id} does not exist`);
    }
    throw badRequest(`Product id: ${id} does not have enough stock`);
  },
};
