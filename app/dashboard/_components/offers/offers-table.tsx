'use client';

import React from 'react';
import { ToggleSwitch } from '@/components/toggle-switch/indext';
import { useConfirmAlert } from '@/hooks/use-confirm-alert';
import { useDeleteOffers } from '@/services/offers/useDeleteOffers';
import { usePutOffers } from '@/services/offers/usePutOffers';
import { Offer } from '@/types/Offers';
import { formatPrice } from '@/utils/format';
import { offerToFormValues } from '@/utils/offers';
import { Badge, RowActions, Thumbnail } from '../shared/ui';

type OffersTableProps = {
  offers: Offer[];
  onEdit: (offer: Offer) => void;
};

export const deleteOfferMessage = (offer: Offer) =>
  `¿Seguro que quieres eliminar "${offer.name}"? Esta acción no se puede deshacer.`;

const useRowActions = (offer: Offer) => {
  const { handleConfirmAlert } = useConfirmAlert();
  const { mutate: updateOffer, isPending: isToggling, variables } = usePutOffers();
  const { mutate: deleteOffer, isPending: isDeleting } = useDeleteOffers();

  // Optimistic value while the request is in flight.
  const enabled = isToggling && variables ? variables.values.enable : offer.enable;

  const toggleEnable = (enable: boolean) =>
    updateOffer({
      id: offer.id,
      values: { ...offerToFormValues(offer), enable },
      successMessage: enable ? 'Promoción activada' : 'Promoción desactivada',
    });

  const remove = () =>
    handleConfirmAlert({
      title: 'Eliminar promoción',
      message: deleteOfferMessage(offer),
      onclick: async () => deleteOffer(offer.id),
    });

  return { enabled, isToggling, isDeleting, toggleEnable, remove };
};

const OfferTableRow = ({ offer, onEdit }: { offer: Offer; onEdit: (offer: Offer) => void }) => {
  const { enabled, isToggling, isDeleting, toggleEnable, remove } = useRowActions(offer);
  return (
    <tr className={`transition-colors hover:bg-gray-50 ${offer.enable ? '' : 'bg-gray-50/60'}`}>
      <td className="py-3 pl-4 pr-3">
        <div className={`flex items-center gap-3 ${offer.enable ? '' : 'opacity-60'}`}>
          <Thumbnail src={offer.image} alt={offer.name} wide />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onEdit(offer)}
                className="max-w-xs truncate text-left font-medium text-gray-900 hover:text-secondary hover:underline focus:outline-none focus-visible:underline"
              >
                {offer.name}
              </button>
              {!offer.enable ? <Badge tone="gray">Inactiva</Badge> : null}
            </div>
            <p className="mt-0.5 line-clamp-1 max-w-md text-sm text-gray-500">
              {offer.description || <span className="italic text-gray-400">Sin descripción</span>}
            </p>
          </div>
        </div>
      </td>
      <td className="px-3 py-3 text-right text-sm font-medium text-gray-900">{formatPrice(offer.price)}</td>
      <td className="px-3 py-3 text-center">
        <ToggleSwitch
          enabled={enabled}
          onToggle={toggleEnable}
          disabled={isToggling}
          label={`${enabled ? 'Desactivar' : 'Activar'} ${offer.name}`}
        />
      </td>
      <td className="py-3 pl-3 pr-4">
        <RowActions name={offer.name} onEdit={() => onEdit(offer)} onDelete={remove} isDeleting={isDeleting} />
      </td>
    </tr>
  );
};

const OfferCard = ({ offer, onEdit }: { offer: Offer; onEdit: (offer: Offer) => void }) => {
  const { enabled, isToggling, isDeleting, toggleEnable, remove } = useRowActions(offer);
  return (
    <li className="flex gap-3 p-4">
      <div className={offer.enable ? '' : 'opacity-60'}>
        <Thumbnail src={offer.image} alt={offer.name} wide />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => onEdit(offer)} className="truncate text-left font-medium text-gray-900">
            {offer.name}
          </button>
          {!offer.enable ? <Badge tone="gray">Inactiva</Badge> : null}
        </div>
        {offer.description ? <p className="mt-0.5 line-clamp-2 text-sm text-gray-500">{offer.description}</p> : null}
        <p className="mt-1 text-sm font-medium text-gray-900">{formatPrice(offer.price)}</p>
        <div className="mt-2 flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs text-gray-600">
            <ToggleSwitch
              enabled={enabled}
              onToggle={toggleEnable}
              disabled={isToggling}
              label={`${enabled ? 'Desactivar' : 'Activar'} ${offer.name}`}
            />
            {enabled ? 'Activa' : 'Inactiva'}
          </span>
          <RowActions name={offer.name} onEdit={() => onEdit(offer)} onDelete={remove} isDeleting={isDeleting} />
        </div>
      </div>
    </li>
  );
};

export const OffersTable = ({ offers, onEdit }: OffersTableProps) => (
  <>
    <div className="hidden overflow-x-auto md:block">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
          <tr>
            <th scope="col" className="py-3 pl-4 pr-3">Promoción</th>
            <th scope="col" className="px-3 py-3 text-right">Precio</th>
            <th scope="col" className="px-3 py-3 text-center">Activa</th>
            <th scope="col" className="py-3 pl-3 pr-4 text-right">
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-surface">
          {offers.map((offer) => (
            <OfferTableRow key={offer.id} offer={offer} onEdit={onEdit} />
          ))}
        </tbody>
      </table>
    </div>
    <ul className="divide-y divide-gray-100 md:hidden">
      {offers.map((offer) => (
        <OfferCard key={offer.id} offer={offer} onEdit={onEdit} />
      ))}
    </ul>
  </>
);
