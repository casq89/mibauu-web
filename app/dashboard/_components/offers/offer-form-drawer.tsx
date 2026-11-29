'use client';

import React from 'react';
import { useFormik } from 'formik';
import { ImageUploader } from '@/components/image-uploader';
import { useConfirmAlert } from '@/hooks/use-confirm-alert';
import { useDeleteOffers } from '@/services/offers/useDeleteOffers';
import { usePostOffers } from '@/services/offers/usePostOffers';
import { usePutOffers } from '@/services/offers/usePutOffers';
import { Offer, OfferFormValues } from '@/types/Offers';
import { emptyOfferForm, offerFormSchema, offerToFormValues } from '@/utils/offers';
import { Field, inputClass, SwitchRow, visibleError } from '../shared/form';
import { FormDrawer } from '../shared/form-drawer';
import { deleteOfferMessage } from './offers-table';

type OfferFormDrawerProps = {
  /** Offer to edit, or null to create a new one. */
  offer: Offer | null;
  onClose: () => void;
};

export const OfferFormDrawer = ({ offer, onClose }: OfferFormDrawerProps) => {
  const isEdit = offer !== null;
  const { handleConfirmAlert } = useConfirmAlert();
  const { mutate: createOffer, isPending: isCreating } = usePostOffers();
  const { mutate: updateOffer, isPending: isUpdating } = usePutOffers();
  const { mutate: deleteOffer, isPending: isDeleting } = useDeleteOffers();

  const formik = useFormik<OfferFormValues>({
    initialValues: offer ? offerToFormValues(offer) : emptyOfferForm,
    validationSchema: offerFormSchema(isEdit),
    onSubmit: (values) => {
      if (offer) {
        updateOffer({ id: offer.id, values }, { onSuccess: onClose });
      } else {
        createOffer(values, { onSuccess: onClose });
      }
    },
  });
  const errorOf = (field: keyof OfferFormValues) => visibleError(formik, field);

  const handleDelete = offer
    ? () =>
        handleConfirmAlert({
          title: 'Eliminar promoción',
          message: deleteOfferMessage(offer),
          onclick: async () => deleteOffer(offer.id, { onSuccess: onClose }),
        })
    : undefined;

  const { values } = formik;

  return (
    <FormDrawer
      title={isEdit ? 'Editar promoción' : 'Nueva promoción'}
      subtitle="La app muestra como banner la primera promoción activa (la más antigua)."
      isDirty={formik.dirty}
      isBusy={isCreating || isUpdating || isDeleting}
      isSubmitting={isCreating || isUpdating}
      submitLabel={isEdit ? 'Guardar cambios' : 'Crear promoción'}
      submitDisabled={isEdit && !formik.dirty}
      onSubmit={formik.handleSubmit}
      onClose={onClose}
      onDelete={handleDelete}
    >
      <ImageUploader
        value={values.image}
        currentUrl={offer?.image}
        shape="wide"
        onChange={(file) => {
          formik.setFieldValue('image', file);
          formik.setFieldTouched('image', true, false);
        }}
        error={errorOf('image')}
      />

      <Field label="Nombre" htmlFor="name" error={errorOf('name')}>
        <input
          id="name"
          name="name"
          autoFocus
          maxLength={100}
          value={values.name}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          className={inputClass(Boolean(errorOf('name')))}
          placeholder="Ej: Combo cachorro"
        />
      </Field>

      <Field label="Descripción (opcional)" htmlFor="description" error={errorOf('description')}>
        <textarea
          id="description"
          name="description"
          rows={3}
          maxLength={255}
          value={values.description}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          className={`${inputClass(Boolean(errorOf('description')))} h-auto py-2`}
        />
      </Field>

      <Field label="Precio" htmlFor="price" error={errorOf('price')}>
        <div className="relative w-48">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">$</span>
          <input
            id="price"
            name="price"
            type="number"
            inputMode="numeric"
            min={0}
            step="any"
            value={values.price}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            className={`${inputClass(Boolean(errorOf('price')))} pl-7`}
          />
        </div>
      </Field>

      <div className="rounded-xl border border-gray-200 p-4">
        <SwitchRow
          id="enable"
          title="Activa"
          description="Las promociones inactivas no aparecen en la app."
          enabled={values.enable}
          onToggle={(enable) => formik.setFieldValue('enable', enable)}
        />
      </div>
    </FormDrawer>
  );
};
