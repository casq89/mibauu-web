import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { miBauuClient } from '../common/serviceBase';
import { Offer, OfferFormValues } from '@/types/Offers';
import { handleError } from '@/utils/requests';
import { buildOfferFormData } from '@/utils/offers';
import { OFFERS_QUERY_KEY } from './useGetOffers';

type PutOfferInput = {
  id: number;
  values: OfferFormValues;
  successMessage?: string;
};

const putOffer = async ({ id, values }: PutOfferInput) => {
  const response = await miBauuClient.put<{ data: Offer[] }>(`/offers/${id}`, buildOfferFormData(values));
  return response.data.data[0];
};

export const usePutOffers = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['put_offers'],
    mutationFn: putOffer,
    onSuccess: (_offer, { successMessage }) => {
      toast.success(successMessage ?? 'Promoción actualizada correctamente');
      return queryClient.invalidateQueries({ queryKey: OFFERS_QUERY_KEY });
    },
    onError: (error) => handleError(error),
  });
};
