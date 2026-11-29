'use client';

import React from 'react';

export const EmptyState = ({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) => (
  <div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
    <h3 className="text-base font-semibold text-gray-900">{title}</h3>
    <p className="max-w-sm text-sm text-gray-500">{description}</p>
    {action ? <div className="mt-2">{action}</div> : null}
  </div>
);

const secondaryButtonClass =
  'rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50';

export const ErrorState = ({
  title,
  onRetry,
  isRetrying,
}: {
  title: string;
  onRetry: () => void;
  isRetrying: boolean;
}) => (
  <EmptyState
    title={title}
    description="Revisa tu conexión e inténtalo de nuevo."
    action={
      <button type="button" onClick={onRetry} disabled={isRetrying} className={secondaryButtonClass}>
        {isRetrying ? 'Reintentando…' : 'Reintentar'}
      </button>
    }
  />
);

export const NoMatchesState = ({ onReset }: { onReset: () => void }) => (
  <EmptyState
    title="Sin resultados"
    description="Nada coincide con la búsqueda o los filtros."
    action={
      <button
        type="button"
        onClick={onReset}
        className="rounded-lg px-4 py-2 text-sm font-medium text-secondary hover:bg-primary/30"
      >
        Limpiar filtros
      </button>
    }
  />
);

export const ListSkeleton = ({ withThumbnail = true }: { withThumbnail?: boolean }) => (
  <ul className="animate-pulse divide-y divide-gray-100" aria-label="Cargando">
    {[...Array(6)].map((_, index) => (
      <li key={index} className="flex items-center gap-4 px-4 py-3">
        {withThumbnail ? <div className="h-14 w-14 rounded-lg bg-gray-200" /> : null}
        <div className="flex-1 space-y-2">
          <div className="h-4 w-1/3 rounded bg-gray-200" />
          <div className="h-3 w-1/5 rounded bg-gray-100" />
        </div>
        <div className="hidden h-4 w-24 rounded bg-gray-200 md:block" />
        <div className="h-6 w-11 rounded-full bg-gray-200" />
      </li>
    ))}
  </ul>
);

export const Pagination = ({
  page,
  pageCount,
  pageSize,
  total,
  onChange,
}: {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}) => {
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const buttonClass =
    'rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <nav className="flex items-center justify-between gap-3 border-t border-gray-200 px-4 py-3" aria-label="Paginación">
      <p className="text-sm text-gray-500">
        {from}–{to} de {total}
      </p>
      {pageCount > 1 ? (
        <div className="flex items-center gap-2">
          <button type="button" className={buttonClass} disabled={page <= 1} onClick={() => onChange(page - 1)}>
            Anterior
          </button>
          <span className="text-sm text-gray-600">
            {page} / {pageCount}
          </span>
          <button type="button" className={buttonClass} disabled={page >= pageCount} onClick={() => onChange(page + 1)}>
            Siguiente
          </button>
        </div>
      ) : null}
    </nav>
  );
};
