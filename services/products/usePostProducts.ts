import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { miBauuClient } from '../common/serviceBase';
import { Product, ProductFormValues } from '@/types/products';
import { handleError } from '@/utils/requests';
import { buildProductFormData } from '@/utils/products';
import { PRODUCTS_QUERY_KEY } from './useGetProducts';

const postProduct = async (values: ProductFormValues) => {
  const response = await miBauuClient.post<{ data: Product[] }>(
    '/products',
    buildProductFormData(values, false)
  );
  return response.data.data[0];
};

export const usePostProducts = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['post_products'],
    mutationFn: postProduct,
    onSuccess: () => {
      toast.success('Producto creado correctamente');
      return queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
    },
    onError: (error) => handleError(error),
  });
};
