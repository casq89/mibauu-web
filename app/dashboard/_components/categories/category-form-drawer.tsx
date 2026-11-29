'use client';

import React from 'react';
import { useFormik } from 'formik';
import { ImageUploader } from '@/components/image-uploader';
import { useConfirmAlert } from '@/hooks/use-confirm-alert';
import { useDeleteCategory } from '@/services/categories/useDeleteCategory';
import { usePostCategories } from '@/services/categories/usePostCategories';
import { usePutCategories } from '@/services/categories/usePutCategories';
import { CategoryFormValues } from '@/types/categories';
import { categoryFormSchema, categoryToFormValues, emptyCategoryForm } from '@/utils/categories';
import { Field, inputClass, SwitchRow, visibleError } from '../shared/form';
import { FormDrawer } from '../shared/form-drawer';
import { pluralize } from '../shared/ui';
import { deleteCategoryMessage } from './categories-table';
import { CategoryRow } from './use-category-filters';

type CategoryFormDrawerProps = {
  /** Category to edit, or null to create a new one. */
  category: CategoryRow | null;
  onClose: () => void;
};

export const CategoryFormDrawer = ({ category, onClose }: CategoryFormDrawerProps) => {
  const isEdit = category !== null;
  const { handleConfirmAlert } = useConfirmAlert();
  const { mutate: createCategory, isPending: isCreating } = usePostCategories();
  const { mutate: updateCategory, isPending: isUpdating } = usePutCategories();
  const { mutate: deleteCategory, isPending: isDeleting } = useDeleteCategory();

  const formik = useFormik<CategoryFormValues>({
    initialValues: category ? categoryToFormValues(category) : emptyCategoryForm,
    validationSchema: categoryFormSchema(isEdit),
    onSubmit: (values) => {
      if (category) {
        updateCategory({ id: category.id, values }, { onSuccess: onClose });
      } else {
        createCategory(values, { onSuccess: onClose });
      }
    },
  });
  const errorOf = (field: keyof CategoryFormValues) => visibleError(formik, field);

  const handleDelete = category
    ? () =>
        handleConfirmAlert({
          title: 'Eliminar categoría',
          message: deleteCategoryMessage(category),
          onclick: async () => deleteCategory(category.id, { onSuccess: onClose }),
        })
    : undefined;

  const subtitle =
    category && category.productCount !== null
      ? `${pluralize(category.productCount, 'producto', 'productos')} en esta categoría`
      : undefined;

  return (
    <FormDrawer
      title={isEdit ? 'Editar categoría' : 'Nueva categoría'}
      subtitle={subtitle}
      isDirty={formik.dirty}
      isBusy={isCreating || isUpdating || isDeleting}
      isSubmitting={isCreating || isUpdating}
      submitLabel={isEdit ? 'Guardar cambios' : 'Crear categoría'}
      submitDisabled={isEdit && !formik.dirty}
      onSubmit={formik.handleSubmit}
      onClose={onClose}
      onDelete={handleDelete}
    >
      <ImageUploader
        value={formik.values.image}
        currentUrl={category?.image}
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
          value={formik.values.name}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          className={inputClass(Boolean(errorOf('name')))}
          placeholder="Ej: Alimentos"
        />
      </Field>

      <Field label="Descripción (opcional)" htmlFor="description" error={errorOf('description')}>
        <textarea
          id="description"
          name="description"
          rows={3}
          maxLength={255}
          value={formik.values.description}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          className={`${inputClass(Boolean(errorOf('description')))} h-auto py-2`}
        />
      </Field>

      <div className="rounded-xl border border-gray-200 p-4">
        <SwitchRow
          id="enable"
          title="Activa"
          description="Las categorías inactivas no aparecen en la app."
          enabled={formik.values.enable}
          onToggle={(enable) => formik.setFieldValue('enable', enable)}
        />
      </div>
    </FormDrawer>
  );
};
