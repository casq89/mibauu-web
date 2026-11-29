import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { miBauuClient } from '../common/serviceBase';
import { Product, ProductFormValues } from '@/types/products';
import { handleError } from '@/utils/requests';
import { buildProductFormData } from '@/utils/products';
import { PRODUCTS_QUERY_KEY } from './useGetProducts';

type PutProductInput = {
  id: number;
  values: ProductFormValues;
  /** Toast shown on success. */
  successMessage?: string;
};

const putProduct = async ({ id, values }: PutProductInput) => {
  const response = await miBauuClient.put<{ data: Product[] }>(
    `/products/${id}`,
    buildProductFormData(values, true)
  );
  return response.data.data[0];
};

export const usePutProducts = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['put_products'],
    mutationFn: putProduct,
    onSuccess: (_product, { successMessage }) => {
      toast.success(successMessage ?? 'Producto actualizado correctamente');
      return queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
    },
    onError: (error) => handleError(error),
  });
};
