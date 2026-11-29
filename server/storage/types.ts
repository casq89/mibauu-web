export type ImageFormat = {
  mimeType: string;
  extension: string;
};

/**
 * Image storage abstraction. The database stores only the image **key** (e.g.
 * `<uuid>.png`); the public URL is built at response time with `publicUrl`, so a
 * domain change never breaks stored images. Another driver (e.g. S3-compatible
 * object storage) can be added by implementing this interface.
 */
export interface ImageStorage {
  /** Stores the image and returns its key. */
  upload(data: Buffer, format: ImageFormat): Promise<string>;
  /** Deletes an image by its key. Keys not owned by this storage are ignored. */
  remove(key: string): Promise<void>;
  /** Public absolute URL for a key. */
  publicUrl(key: string): string;
}
