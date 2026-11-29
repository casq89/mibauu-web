'use client';

import React from 'react';
import { ToggleSwitch } from '@/components/toggle-switch/indext';

export const inputClass = (hasError: boolean) =>
  `h-10 w-full rounded-lg border bg-surface px-3 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 disabled:bg-gray-100 disabled:text-gray-400 ${
    hasError
      ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
      : 'border-gray-300 focus:border-secondary focus:ring-secondary/20'
  }`;

export const Field = ({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) => (
  <div>
    <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-gray-700">
      {label}
    </label>
    {children}
    {error ? (
      <p className="mt-1 text-xs text-red-600" role="alert">
        {error}
      </p>
    ) : hint ? (
      <p className="mt-1 text-xs text-gray-500">{hint}</p>
    ) : null}
  </div>
);

export const SwitchRow = ({
  id,
  title,
  description,
  enabled,
  onToggle,
}: {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
  onToggle: (value: boolean) => void;
}) => (
  <div className="flex items-start justify-between gap-4">
    <div>
      <label htmlFor={id} className="text-sm font-medium text-gray-700">
        {title}
      </label>
      <p className="text-xs text-gray-500">{description}</p>
    </div>
    <ToggleSwitch id={id} enabled={enabled} onToggle={onToggle} label={title} />
  </div>
);

/** Errors appear once a field was touched or the user tried to submit. */
export const visibleError = (
  formik: {
    touched: Record<string, unknown>;
    errors: Record<string, unknown>;
    submitCount: number;
  },
  field: string
) =>
  formik.touched[field] || formik.submitCount > 0
    ? (formik.errors[field] as string | undefined)
    : undefined;
