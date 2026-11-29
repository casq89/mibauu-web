'use client';

import React from 'react';
import { useFormik } from 'formik';
import { ImageUploader } from '@/components/image-uploader';
import { useConfirmAlert } from '@/hooks/use-confirm-alert';
import { useDeleteProducts } from '@/services/products/useDeleteProduct';
import { usePostProducts } from '@/services/products/usePostProducts';
import { usePutProducts } from '@/services/products/usePutProducts';
import { SelectOptions } from '@/types/global';
import { Product, ProductFormValues } from '@/types/products';
import { formatPrice } from '@/utils/format';
import {
  emptyProductForm,
  finalPrice,
  productFormSchema,
  productToFormValues,
} from '@/utils/products';
import { Field, inputClass, SwitchRow, visibleError } from '../shared/form';
import { FormDrawer } from '../shared/form-drawer';

type ProductFormDrawerProps = {
  /** Product to edit, or null to create a new one. */
  product: Product | null;
  categories: SelectOptions[];
  onClose: () => void;
};

export const ProductFormDrawer = ({ product, categories, onClose }: ProductFormDrawerProps) => {
  const isEdit = product !== null;
  const { handleConfirmAlert } = useConfirmAlert();
  const { mutate: createProduct, isPending: isCreating } = usePostProducts();
  const { mutate: updateProduct, isPending: isUpdating } = usePutProducts();
  const { mutate: deleteProduct, isPending: isDeleting } = useDeleteProducts();

  const formik = useFormik<ProductFormValues>({
    initialValues: product ? productToFormValues(product) : emptyProductForm,
    validationSchema: productFormSchema(isEdit),
    onSubmit: (values) => {
      if (product) {
        updateProduct({ id: product.id, values }, { onSuccess: onClose });
      } else {
        createProduct(values, { onSuccess: onClose });
      }
    },
  });
  const errorOf = (field: keyof ProductFormValues) => visibleError(formik, field);

  const handleDelete = product
    ? () =>
        handleConfirmAlert({
          title: 'Eliminar producto',
          message: `¿Seguro que quieres eliminar "${product.name}"? Esta acción no se puede deshacer.`,
          onclick: async () => deleteProduct(product.id, { onSuccess: onClose }),
        })
    : undefined;

  const { values } = formik;
  const previewPrice =
    values.promotion && typeof values.price === 'number' && typeof values.disccount === 'number'
      ? finalPrice({ price: values.price, promotion: true, disccount: values.disccount })
      : null;

  return (
    <FormDrawer
      title={isEdit ? 'Editar producto' : 'Nuevo producto'}
      subtitle={isEdit ? `Código #${product.code}` : 'El código se asigna automáticamente al crearlo.'}
      isDirty={formik.dirty}
      isBusy={isCreating || isUpdating || isDeleting}
      isSubmitting={isCreating || isUpdating}
      submitLabel={isEdit ? 'Guardar cambios' : 'Crear producto'}
      submitDisabled={isEdit && !formik.dirty}
      onSubmit={formik.handleSubmit}
      onClose={onClose}
      onDelete={handleDelete}
    >
      <ImageUploader
        value={values.image}
        currentUrl={product?.imagen_url}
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
          placeholder="Ej: Concentrado perro adulto 2kg"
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

      <Field label="Categoría" htmlFor="category_id">
        <select
          id="category_id"
          name="category_id"
          value={values.category_id}
          onChange={formik.handleChange}
          className={inputClass(false)}
        >
          <option value="">Sin categoría</option>
          {categories.map(({ value, label }) => (
            <option key={value} value={String(value)}>
              {label}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Precio" htmlFor="price" error={errorOf('price')}>
          <div className="relative">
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
        <Field label="Cantidad en stock" htmlFor="stock" error={errorOf('stock')}>
          <input
            id="stock"
            name="stock"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={values.stock}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            className={inputClass(Boolean(errorOf('stock')))}
          />
        </Field>
      </div>

      {isEdit ? (
        <Field
          label="Código"
          htmlFor="code"
          error={errorOf('code')}
          hint="Debe ser único. Cámbialo solo si es necesario."
        >
          <input
            id="code"
            name="code"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={values.code}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            className={inputClass(Boolean(errorOf('code')))}
          />
        </Field>
      ) : null}

      <div className="space-y-4 rounded-xl border border-gray-200 p-4">
        <SwitchRow
          id="promotion"
          title="En promoción"
          description="Se muestra destacado en la app con su descuento."
          enabled={values.promotion}
          onToggle={(promotion) => formik.setFieldValue('promotion', promotion)}
        />
        <Field
          label="Descuento"
          htmlFor="disccount"
          error={values.promotion ? errorOf('disccount') : undefined}
          hint={
            values.promotion
              ? previewPrice !== null && typeof values.price === 'number'
                ? `Precio final: ${formatPrice(previewPrice)} (antes ${formatPrice(values.price)})`
                : 'Porcentaje de descuento sobre el precio.'
              : 'Activa la promoción para aplicar un descuento.'
          }
        >
          <div className="relative w-32">
            <input
              id="disccount"
              name="disccount"
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              step={1}
              disabled={!values.promotion}
              value={values.disccount}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              className={`${inputClass(Boolean(values.promotion && errorOf('disccount')))} pr-8`}
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">%</span>
          </div>
        </Field>
      </div>

      <div className="rounded-xl border border-gray-200 p-4">
        <SwitchRow
          id="enable"
          title="Activo"
          description="Los productos inactivos no aparecen en la app."
          enabled={values.enable}
          onToggle={(enable) => formik.setFieldValue('enable', enable)}
        />
      </div>
    </FormDrawer>
  );
};
