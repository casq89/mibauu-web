'use client';

import React from 'react';
import { ImageUI } from '@/components/image';

// Small building blocks shared by the dashboard list screens.

type IconProps = { className?: string };

export const EditIcon = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg aria-hidden className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125" />
  </svg>
);

export const DeleteIcon = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg aria-hidden className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
  </svg>
);

export const CloseIcon = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg aria-hidden className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
  </svg>
);

export const PlusIcon = ({ className = 'h-4 w-4' }: IconProps) => (
  <svg aria-hidden className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
  </svg>
);

export type BadgeTone = 'red' | 'amber' | 'pink' | 'gray' | 'green' | 'blue' | 'violet';

export const Badge = ({ children, tone }: { children: React.ReactNode; tone: BadgeTone }) => {
  const tones: Record<BadgeTone, string> = {
    green: 'bg-green-50 text-green-700 ring-green-200',
    red: 'bg-red-50 text-red-700 ring-red-200',
    amber: 'bg-amber-50 text-amber-800 ring-amber-200',
    pink: 'bg-primary/40 text-on-primary ring-primary dark:bg-primary/15 dark:text-primary dark:ring-primary/30',
    gray: 'bg-gray-100 text-gray-600 ring-gray-200',
    blue: 'bg-blue-50 text-blue-700 ring-blue-200',
    violet: 'bg-violet-50 text-violet-700 ring-violet-200',
  };
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[tone]}`}>
      {children}
    </span>
  );
};

export const IconButton = ({
  label,
  onClick,
  disabled,
  tone = 'default',
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: 'default' | 'danger';
  children: React.ReactNode;
}) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    onClick={onClick}
    disabled={disabled}
    className={`rounded-lg p-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/50 disabled:opacity-40 ${
      tone === 'danger'
        ? 'text-gray-400 hover:bg-red-50 hover:text-red-600'
        : 'text-gray-500 hover:bg-primary/30 hover:text-secondary'
    }`}
  >
    {children}
  </button>
);

/** Edit + delete buttons used at the end of every row. */
export const RowActions = ({
  name,
  onEdit,
  onDelete,
  isDeleting,
}: {
  name: string;
  onEdit: () => void;
  onDelete: () => void;
  isDeleting?: boolean;
}) => (
  <div className="flex justify-end gap-1">
    <IconButton label={`Editar ${name}`} onClick={onEdit}>
      <EditIcon />
    </IconButton>
    <IconButton label={`Eliminar ${name}`} onClick={onDelete} disabled={isDeleting} tone="danger">
      <DeleteIcon />
    </IconButton>
  </div>
);

/** List thumbnail; `wide` matches 16:9 banner images (offers). */
export const Thumbnail = ({ src, alt, wide = false }: { src: string | null; alt: string; wide?: boolean }) => (
  <div
    className={`relative h-14 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-gray-50 ${wide ? 'w-24' : 'w-14'}`}
  >
    <ImageUI
      src={src ?? ''}
      alt={alt}
      width={wide ? 96 : 56}
      height={56}
      className={`h-14 object-cover ${wide ? 'w-24' : 'w-14'}`}
    />
  </div>
);

export const PrimaryButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary shadow-sm hover:bg-primary/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
  >
    <PlusIcon />
    {label}
  </button>
);

/** Screen title with an item count and the main action. */
export const PageHeader = ({
  title,
  countLabel,
  action,
}: {
  title: string;
  countLabel?: string | null;
  action?: React.ReactNode;
}) => (
  <div className="flex flex-wrap items-center justify-between gap-3">
    <div>
      <h1 className="text-2xl font-semibold text-gray-900">{title}</h1>
      {countLabel ? <p className="text-sm text-gray-500">{countLabel}</p> : null}
    </div>
    {action}
  </div>
);

/** "1 producto" / "3 productos" */
export const pluralize = (count: number, singular: string, plural: string) =>
  `${count} ${count === 1 ? singular : plural}`;
