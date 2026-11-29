'use client';

import React from 'react';

export const selectClass =
  'h-10 w-full rounded-lg border border-gray-300 bg-surface px-3 text-sm text-gray-700 focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20';

export const Toolbar = ({ children }: { children: React.ReactNode }) => (
  <div className="flex flex-col gap-3 border-b border-gray-200 p-4 lg:flex-row lg:items-center">
    {children}
  </div>
);

export const SearchInput = ({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
}) => (
  <label className="relative flex-1 lg:max-w-xs">
    <span className="sr-only">{label}</span>
    <svg aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-4.35-4.35M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z" />
    </svg>
    <input
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="h-10 w-full rounded-lg border border-gray-300 bg-surface pl-9 pr-3 text-sm text-gray-800 placeholder:text-gray-400 focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
    />
  </label>
);

export const FilterSelect = ({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) => (
  <label>
    <span className="sr-only">{label}</span>
    <select className={selectClass} value={value} onChange={(event) => onChange(event.target.value)}>
      {children}
    </select>
  </label>
);

export const ResetFiltersButton = ({ onClick }: { onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    className="col-span-2 h-10 rounded-lg px-3 text-sm font-medium text-secondary hover:bg-primary/30 sm:col-span-1"
  >
    Limpiar filtros
  </button>
);

/** Status filter shared by every screen with an `enable` flag. */
export type StatusFilter = 'all' | 'enabled' | 'disabled';

export const matchesStatus = (enable: boolean, status: StatusFilter) =>
  status === 'all' || (status === 'enabled' ? enable : !enable);

export const StatusSelect = ({
  value,
  onChange,
}: {
  value: StatusFilter;
  onChange: (value: StatusFilter) => void;
}) => (
  <FilterSelect label="Estado" value={value} onChange={(next) => onChange(next as StatusFilter)}>
    <option value="all">Todos los estados</option>
    <option value="enabled">Activos</option>
    <option value="disabled">Inactivos</option>
  </FilterSelect>
);
