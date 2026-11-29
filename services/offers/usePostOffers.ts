import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { miBauuClient } from '../common/serviceBase';
import { Offer, OfferFormValues } from '@/types/Offers';
import { handleError } from '@/utils/requests';
import { buildOfferFormData } from '@/utils/offers';
import { OFFERS_QUERY_KEY } from './useGetOffers';

const postOffer = async (values: OfferFormValues) => {
  const response = await miBauuClient.post<{ data: Offer[] }>('/offers', buildOfferFormData(values));
  return response.data.data[0];
};

export const usePostOffers = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['post_offers'],
    mutationFn: postOffer,
    onSuccess: () => {
      toast.success('Promoción creada correctamente');
      return queryClient.invalidateQueries({ queryKey: OFFERS_QUERY_KEY });
    },
    onError: (error) => handleError(error),
  });
};
