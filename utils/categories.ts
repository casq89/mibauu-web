import * as Yup from 'yup';
import { Category, CategoryFormValues } from '@/types/categories';
import { SelectOptions } from '@/types/global';

export const getSelectOptions = (categories: Category[] = []): SelectOptions[] =>
  categories.map(({ id, name }) => ({ label: name, value: id }));

export const emptyCategoryForm: CategoryFormValues = {
  name: '',
  description: '',
  enable: true,
  image: null,
};

export const categoryToFormValues = (category: Category): CategoryFormValues => ({
  name: category.name,
  description: category.description ?? '',
  enable: category.enable,
  image: null,
});

export const categoryFormSchema = (isEdit: boolean) =>
  Yup.object({
    name: Yup.string()
      .trim()
      .required('El nombre es obligatorio')
      .max(100, 'Máximo 100 caracteres'),
    description: Yup.string().trim().max(255, 'Máximo 255 caracteres'),
    enable: Yup.boolean(),
    image: Yup.mixed()
      .nullable()
      .test(
        'required-on-create',
        'La imagen es obligatoria',
        (value) => isEdit || value instanceof File
      ),
  });

/**
 * Multipart body for POST/PUT /api/categories. PUT is partial: only the given fields are
 * sent, and the image only when a new file was chosen.
 */
export const buildCategoryFormData = (values: Partial<CategoryFormValues>) => {
  const formData = new FormData();
  if (values.image) formData.append('image', values.image);
  if (values.name !== undefined) formData.append('name', values.name.trim());
  if (values.description !== undefined) formData.append('description', values.description.trim());
  if (values.enable !== undefined) formData.append('enable', values.enable ? 'true' : 'false');
  return formData;
};
