import * as Yup from 'yup';
import { Product, ProductFormValues } from '@/types/products';

/** Products with this stock or less are flagged as "low stock". */
export const LOW_STOCK_THRESHOLD = 5;

export const emptyProductForm: ProductFormValues = {
  name: '',
  description: '',
  category_id: '',
  price: '',
  stock: '',
  code: '',
  promotion: false,
  disccount: '',
  enable: true,
  image: null,
};

export const productToFormValues = (product: Product): ProductFormValues => ({
  name: product.name,
  description: product.description ?? '',
  category_id: product.category_id == null ? '' : String(product.category_id),
  price: product.price,
  stock: product.stock,
  code: product.code,
  promotion: product.promotion,
  disccount: product.disccount ?? 0,
  enable: product.enable,
  image: null,
});

/** Price after the promotion discount (percentage). */
export const finalPrice = ({
  price,
  promotion,
  disccount,
}: Pick<Product, 'price' | 'promotion' | 'disccount'>) =>
  promotion && disccount > 0 ? Math.round(price * (1 - disccount / 100)) : price;

// Empty inputs ('') become undefined so `required` reports them instead of a type error.
const numberField = () =>
  Yup.number()
    .transform((value, original) => (original === '' ? undefined : value))
    .typeError('Debe ser un número');

export const productFormSchema = (isEdit: boolean) =>
  Yup.object({
    name: Yup.string()
      .trim()
      .required('El nombre es obligatorio')
      .max(100, 'Máximo 100 caracteres'),
    description: Yup.string().trim().max(255, 'Máximo 255 caracteres'),
    category_id: Yup.string(),
    price: numberField()
      .required('El precio es obligatorio')
      .min(0, 'El precio no puede ser negativo'),
    stock: numberField()
      .required('La cantidad es obligatoria')
      .integer('Debe ser un número entero')
      .min(0, 'La cantidad no puede ser negativa'),
    code: isEdit
      ? numberField()
          .required('El código es obligatorio')
          .integer('Debe ser un número entero')
          .positive('Debe ser mayor que 0')
      : Yup.mixed(),
    promotion: Yup.boolean(),
    disccount: Yup.mixed().when('promotion', {
      is: true,
      then: () =>
        numberField()
          .required('Indica el porcentaje de descuento')
          .min(0, 'No puede ser negativo')
          .max(100, 'Máximo 100%'),
    }),
    enable: Yup.boolean(),
    image: Yup.mixed().nullable().test(
      'required-on-create',
      'La imagen es obligatoria',
      (value) => isEdit || value instanceof File
    ),
  });

/**
 * Multipart body for POST/PUT /api/products. `code` is only sent on edit (the backend
 * assigns it on create) and the image only when a new file was chosen.
 */
export const buildProductFormData = (values: ProductFormValues, isEdit: boolean) => {
  const formData = new FormData();
  if (values.image) formData.append('image', values.image);
  if (isEdit) formData.append('code', String(values.code));
  formData.append('name', values.name.trim());
  formData.append('description', values.description.trim());
  formData.append('price', String(values.price));
  formData.append('stock', String(values.stock));
  formData.append('category_id', values.category_id);
  formData.append('promotion', values.promotion ? 'true' : 'false');
  // The discount only applies to promotions; reset it otherwise.
  formData.append('disccount', values.promotion ? String(values.disccount || 0) : '0');
  formData.append('enable', values.enable ? 'true' : 'false');
  return formData;
};
