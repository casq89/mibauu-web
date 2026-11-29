'use client';

import React from 'react';
import { Consent, ConsentOption } from '@/types/consents';
import { formatDateTime } from '@/utils/format';
import { Badge, pluralize } from '../shared/ui';
import { OptionSummary } from './use-consent-filters';

const OptionBadges = ({ options }: { options: ConsentOption[] }) =>
  options.length === 0 ? (
    <span className="text-sm italic text-gray-400">Sin opciones</span>
  ) : (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <span key={option.id} title={option.description}>
          <Badge tone={option.enable ? 'green' : 'gray'}>
            <span aria-hidden className="mr-1">{option.enable ? '✓' : '✕'}</span>
            {option.name}
            <span className="sr-only">: {option.enable ? 'aceptado' : 'rechazado'}</span>
          </Badge>
        </span>
      ))}
    </div>
  );

const DeviceId = ({ value }: { value: string }) => (
  <code className="break-all rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-700">{value}</code>
);

export const ConsentsTable = ({ consents }: { consents: Consent[] }) => (
  <>
    <div className="hidden overflow-x-auto md:block">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
          <tr>
            <th scope="col" className="py-3 pl-4 pr-3">Dispositivo</th>
            <th scope="col" className="px-3 py-3">Consentimientos</th>
            <th scope="col" className="py-3 pl-3 pr-4 text-right">Última actualización</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-surface">
          {consents.map((consent) => (
            <tr key={consent.id} className="hover:bg-gray-50">
              <td className="py-3 pl-4 pr-3">
                <DeviceId value={consent.device_id} />
                <p className="mt-1 text-xs text-gray-400">Registrado {formatDateTime(consent.created_at)}</p>
              </td>
              <td className="px-3 py-3">
                <OptionBadges options={consent.consent_options} />
              </td>
              <td className="whitespace-nowrap py-3 pl-3 pr-4 text-right text-sm text-gray-600">
                {formatDateTime(consent.updated_at)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <ul className="divide-y divide-gray-100 md:hidden">
      {consents.map((consent) => (
        <li key={consent.id} className="space-y-2 p-4">
          <DeviceId value={consent.device_id} />
          <OptionBadges options={consent.consent_options} />
          <p className="text-xs text-gray-500">Actualizado {formatDateTime(consent.updated_at)}</p>
        </li>
      ))}
    </ul>
  </>
);

/** Acceptance rate per option, shown above the table. */
export const ConsentSummary = ({ summary }: { summary: OptionSummary[] }) =>
  summary.length === 0 ? null : (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {summary.map((option) => {
        const percent = Math.round((option.accepted / option.total) * 100);
        return (
          <div key={option.name} className="rounded-2xl border border-gray-200 bg-surface p-3 shadow-sm md:p-4">
            <p className="truncate text-sm font-medium text-gray-700" title={option.description}>
              {option.name}
            </p>
            <p className="mt-1 text-2xl font-semibold text-gray-900">{percent}%</p>
            <div
              className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Aceptación de ${option.name}`}
            >
              <div className="h-full rounded-full bg-green-500" style={{ width: `${percent}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-gray-500">
              {option.accepted} de {pluralize(option.total, 'dispositivo', 'dispositivos')}{' '}
              {option.accepted === 1 ? 'acepta' : 'aceptan'}
            </p>
          </div>
        );
      })}
    </div>
  );
