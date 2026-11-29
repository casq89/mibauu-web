import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { miBauuClient } from '../common/serviceBase';
import { Category, CategoryFormValues } from '@/types/categories';
import { handleError } from '@/utils/requests';
import { buildCategoryFormData } from '@/utils/categories';
import { CATEGORIES_QUERY_KEY } from './useGetCategories';

const postCategory = async (values: CategoryFormValues) => {
  const response = await miBauuClient.post<{ data: Category[] }>(
    '/categories',
    buildCategoryFormData(values)
  );
  return response.data.data[0];
};

export const usePostCategories = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['post_categories'],
    mutationFn: postCategory,
    onSuccess: () => {
      toast.success('Categoría creada correctamente');
      return queryClient.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEY });
    },
    onError: (error) => handleError(error),
  });
};
