import 'server-only';
import path from 'node:path';
import { getEnv } from '@/server/config/env';
import { readImageFile } from './image-file';
import { LocalImageStorage } from './local-storage';

let storage: LocalImageStorage | undefined;

export const getImageStorage = () => {
  if (!storage) {
    const { UPLOADS_DIR, APP_URL } = getEnv();
    storage = new LocalImageStorage(
      path.resolve(process.cwd(), UPLOADS_DIR),
      APP_URL.replace(/\/$/, '')
    );
  }
  return storage;
};

/** Validates and stores an uploaded image, returning its key (the value saved in the DB). */
export const storeImage = async (file: File) => {
  const { data, format } = await readImageFile(file);
  return getImageStorage().upload(data, format);
};

/** Best-effort delete: a leftover file must not fail a request that already succeeded. */
export const removeImageQuietly = async (key: string | null | undefined) => {
  if (!key) return;
  try {
    await getImageStorage().remove(key);
  } catch (error) {
    console.error('[storage] could not remove image', key, error);
  }
};

const ABSOLUTE_URL = /^https?:///i;

/**
 * Turns a stored image value into the public URL sent to clients. Absolute URLs
 * (legacy data that was never migrated) are returned unchanged.
 */
export const toPublicImageUrl = (value: string | null): string | null => {
  if (!value) return null;
  if (ABSOLUTE_URL.test(value)) return value;
  return getImageStorage().publicUrl(value);
};
