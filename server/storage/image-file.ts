import { MAX_FILE_SIZE } from '@/constants/global';
import { badRequest } from '@/server/http/errors';
import type { ImageFormat } from './types';

const SIGNATURES: { format: ImageFormat; matches: (bytes: Buffer) => boolean }[] = [
  {
    format: { mimeType: 'image/jpeg', extension: 'jpg' },
    matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  {
    format: { mimeType: 'image/png', extension: 'png' },
    matches: (b) =>
      b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    format: { mimeType: 'image/webp', extension: 'webp' },
    matches: (b) =>
      b.subarray(0, 4).toString('ascii') === 'RIFF' &&
      b.subarray(8, 12).toString('ascii') === 'WEBP',
  },
];

export const IMAGE_EXTENSIONS = SIGNATURES.map((s) => s.format.extension);

export const mimeTypeForExtension = (extension: string) =>
  SIGNATURES.find((s) => s.format.extension === extension)?.format.mimeType;

/**
 * Reads an uploaded file and checks its size and real format (magic bytes), so the
 * client-declared content type cannot be spoofed. Allowed: JPEG, PNG, WebP.
 */
export const readImageFile = async (
  file: File
): Promise<{ data: Buffer; format: ImageFormat }> => {
  if (file.size > MAX_FILE_SIZE) {
    throw badRequest(`image: must be at most ${MAX_FILE_SIZE / (1024 * 1024)}MB`);
  }

  const data = Buffer.from(await file.arrayBuffer());
  const signature = SIGNATURES.find((s) => s.matches(data));
  if (!signature) throw badRequest('image: must be a JPEG, PNG or WebP image');

  return { data, format: signature.format };
};
