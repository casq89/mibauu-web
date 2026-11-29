import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { IMAGE_EXTENSIONS } from './image-file';
import type { ImageFormat, ImageStorage } from './types';

/** Public route that serves stored images: app/api/images/[name]/route.ts */
export const IMAGES_ROUTE = '/api/images';

const FILE_NAME_PATTERN = new RegExp(
  `^[0-9a-f-]{36}\\.(${IMAGE_EXTENSIONS.join('|')})$`
);

/** Only `<uuid>.<ext>` names are accepted, which rules out path traversal. */
export const isValidImageName = (name: string) => FILE_NAME_PATTERN.test(name);

export class LocalImageStorage implements ImageStorage {
  constructor(
    private readonly directory: string,
    private readonly publicBaseUrl: string
  ) {}

  async upload(data: Buffer, format: ImageFormat) {
    const name = `${randomUUID()}.${format.extension}`;
    await mkdir(this.directory, { recursive: true });
    await writeFile(path.join(this.directory, name), data);
    return name;
  }

  async remove(key: string) {
    if (!isValidImageName(key)) return; // e.g. legacy absolute URLs from the old storage

    try {
      await unlink(path.join(this.directory, key));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  publicUrl(key: string) {
    return `${this.publicBaseUrl}${IMAGES_ROUTE}/${key}`;
  }

  /** Returns the file contents, or null if it does not exist. */
  async read(name: string) {
    if (!isValidImageName(name)) return null;
    try {
      return await readFile(path.join(this.directory, name));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  }
}
