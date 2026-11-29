import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { miBauuClient } from '../common/serviceBase';
import { handleError } from '@/utils/requests';
import { OFFERS_QUERY_KEY } from './useGetOffers';

const deleteOffer = async (id: number) => {
  await miBauuClient.delete(`/offers/${id}`);
};

export const useDeleteOffers = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['delete_offers'],
    mutationFn: deleteOffer,
    onSuccess: () => {
      toast.success('Promoción eliminada correctamente');
      return queryClient.invalidateQueries({ queryKey: OFFERS_QUERY_KEY });
    },
    onError: (error) => handleError(error),
  });
};
