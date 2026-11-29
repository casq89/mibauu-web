import * as Yup from 'yup';
import { Offer, OfferFormValues } from '@/types/Offers';

export const emptyOfferForm: OfferFormValues = {
  name: '',
  description: '',
  price: '',
  enable: true,
  image: null,
};

export const offerToFormValues = (offer: Offer): OfferFormValues => ({
  name: offer.name,
  description: offer.description ?? '',
  price: offer.price,
  enable: offer.enable,
  image: null,
});

export const offerFormSchema = (isEdit: boolean) =>
  Yup.object({
    name: Yup.string()
      .trim()
      .required('El nombre es obligatorio')
      .max(100, 'Máximo 100 caracteres'),
    description: Yup.string().trim().max(255, 'Máximo 255 caracteres'),
    price: Yup.number()
      .transform((value, original) => (original === '' ? undefined : value))
      .typeError('Debe ser un número')
      .required('El precio es obligatorio')
      .min(0, 'El precio no puede ser negativo'),
    enable: Yup.boolean(),
    image: Yup.mixed()
      .nullable()
      .test(
        'required-on-create',
        'La imagen es obligatoria',
        (value) => isEdit || value instanceof File
      ),
  });

/** Multipart body for POST/PUT /api/offers. The image is only sent when a new file was chosen. */
export const buildOfferFormData = (values: OfferFormValues) => {
  const formData = new FormData();
  if (values.image) formData.append('image', values.image);
  formData.append('name', values.name.trim());
  formData.append('description', values.description.trim());
  formData.append('price', String(values.price));
  formData.append('enable', values.enable ? 'true' : 'false');
  return formData;
};
