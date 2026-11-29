'use client';

import React from 'react';
import { formatPercent, relativeChange } from '@/utils/metrics';

type StatTileProps = {
  label: string;
  value: string;
  current: number;
  previous: number;
  /** "los 30 días anteriores" */
  previousLabel: string;
  /** Extra line under the value (e.g. cancelled orders). */
  hint?: string;
};

/** Headline number with its change vs. the previous period (arrow + sign, not color alone). */
export const StatTile = ({ label, value, current, previous, previousLabel, hint }: StatTileProps) => {
  const change = relativeChange(current, previous);

  const renderChange = () => {
    if (change === null) {
      return <span className="text-gray-500">{current > 0 ? 'Sin datos de ' : 'Sin ventas en '}{previousLabel}</span>;
    }
    if (Math.round(change * 100) === 0) {
      return <span className="text-gray-500">Igual que {previousLabel}</span>;
    }
    const isUp = change > 0;
    return (
      <>
        <span className={`font-medium ${isUp ? 'text-green-700' : 'text-red-700'}`}>
          <span aria-hidden>{isUp ? '▲' : '▼'}</span> {isUp ? 'Subió' : 'Bajó'} {formatPercent(change)}
        </span>{' '}
        <span className="text-gray-500">vs. {previousLabel}</span>
      </>
    );
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-surface p-4 shadow-sm">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-gray-900 md:text-3xl">{value}</p>
      <p className="mt-1 text-xs leading-5">{renderChange()}</p>
      {hint ? <p className="text-xs text-gray-500">{hint}</p> : null}
    </div>
  );
};
