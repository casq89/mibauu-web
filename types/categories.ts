export type Category = {
  id: number;
  name: string;
  description: string;
  /** Absolute image URL, or null for legacy categories without image. */
  image: string | null;
  enable: boolean;
};

export type CategoryFormValues = {
  name: string;
  description: string;
  enable: boolean;
  /** Newly selected file; null keeps the current image. */
  image: File | null;
};
