'use client';

import React from 'react';
import Image from 'next/image';
import { validateImageFile } from '@/utils/images';

type ImageUploaderProps = {
  /** Newly selected file (takes precedence over `currentUrl`). */
  value: File | null;
  /** Image already saved, shown until a new file is chosen. */
  currentUrl?: string | null;
  onChange: (file: File) => void;
  error?: string;
  id?: string;
  /** 'wide' for full-width banners (16:9), 'square' for catalog thumbnails. */
  shape?: ImageShape;
};

export type ImageShape = 'square' | 'wide';

const SHAPES: Record<ImageShape, { box: string; hint: string }> = {
  square: { box: 'h-48', hint: 'Recomendado: WebP cuadrado (ej. 800×800).' },
  wide: {
    box: 'aspect-video',
    hint: 'Recomendado: WebP horizontal 16:9 (ej. 1600×900); ocupa todo el ancho en la app.',
  },
};

/** Click, keyboard or drag & drop image picker with preview and validation. */
export const ImageUploader = ({
  value,
  currentUrl,
  onChange,
  error,
  id = 'image',
  shape = 'square',
}: ImageUploaderProps) => {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [isBroken, setIsBroken] = React.useState(false);

  React.useEffect(() => {
    if (!value) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(value);
    setPreviewUrl(url);
    setIsBroken(false);
    return () => URL.revokeObjectURL(url);
  }, [value]);

  const src = previewUrl ?? currentUrl ?? null;
  const showImage = Boolean(src) && !isBroken;

  const selectFile = (file: File | undefined) => {
    if (!file) return;
    const message = validateImageFile(file);
    setLocalError(message);
    if (!message) onChange(file);
  };

  const handleDrop = (event: React.DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setIsDragging(false);
    selectFile(event.dataTransfer.files?.[0]);
  };

  const message = localError ?? error;

  return (
    <div>
      <button
        type="button"
        id={id}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        aria-describedby={`${id}-help`}
        className={`group relative flex ${SHAPES[shape].box} w-full items-center justify-center overflow-hidden rounded-xl border-2 border-dashed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/50 ${
          isDragging
            ? 'border-secondary bg-primary/20'
            : message
              ? 'border-red-400 bg-red-50'
              : 'border-gray-300 bg-gray-50 hover:border-secondary'
        }`}
      >
        {showImage ? (
          <>
            <Image
              src={src as string}
              alt="Vista previa de la imagen"
              fill
              sizes="480px"
              className="object-contain"
              onError={() => setIsBroken(true)}
            />
            <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-sm font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              Cambiar imagen
            </span>
          </>
        ) : (
          <span className="flex flex-col items-center gap-2 px-4 text-center text-sm text-gray-500">
            <svg aria-hidden className="h-8 w-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
            </svg>
            <span>
              <span className="font-medium text-secondary">Haz clic para subir</span> o arrastra una imagen
            </span>
          </span>
        )}
      </button>
      <p id={`${id}-help`} className={`mt-1 text-xs ${message ? 'text-red-600' : 'text-gray-500'}`}>
        {message ?? `JPG, PNG o WebP. Máximo 2 MB. ${SHAPES[shape].hint}`}
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        tabIndex={-1}
        onChange={(event) => {
          selectFile(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
    </div>
  );
};
