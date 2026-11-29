import { MAX_FILE_SIZE, VALID_TYPES_PHOTO } from '@/constants/global';

/** Returns a user-facing error message, or null if the file is a valid image. */
export const validateImageFile = (file: File): string | null => {
  if (!VALID_TYPES_PHOTO.includes(file.type)) {
    return 'Formato no válido. Sube una imagen .jpg, .png o .webp.';
  }
  if (file.size > MAX_FILE_SIZE) {
    return `La imagen es demasiado grande. El máximo es ${MAX_FILE_SIZE / (1024 * 1024)} MB.`;
  }
  return null;
};
