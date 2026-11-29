import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { miBauuClient } from '../common/serviceBase';
import { handleError } from '@/utils/requests';
import { PRODUCTS_QUERY_KEY } from '../products/useGetProducts';
import { CATEGORIES_QUERY_KEY } from './useGetCategories';

const deleteCategory = async (id: number) => {
  await miBauuClient.delete(`/categories/${id}`);
};

export const useDeleteCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['delete_category'],
    mutationFn: deleteCategory,
    onSuccess: () => {
      toast.success('Categoría eliminada correctamente');
      // The backend leaves its products without category.
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY }),
      ]);
    },
    onError: (error) => handleError(error),
  });
};
