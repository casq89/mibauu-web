import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { miBauuClient } from '../common/serviceBase';
import { handleError } from '@/utils/requests';
import { PRODUCTS_QUERY_KEY } from './useGetProducts';

const deleteProduct = async (id: number) => {
  await miBauuClient.delete(`/products/${id}`);
};

export const useDeleteProducts = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['delete_products'],
    mutationFn: deleteProduct,
    onSuccess: () => {
      toast.success('Producto eliminado correctamente');
      return queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
    },
    onError: (error) => handleError(error),
  });
};
