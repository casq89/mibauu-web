import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { miBauuClient } from '../common/serviceBase';
import { Category, CategoryFormValues } from '@/types/categories';
import { handleError } from '@/utils/requests';
import { buildCategoryFormData } from '@/utils/categories';
import { PRODUCTS_QUERY_KEY } from '../products/useGetProducts';
import { CATEGORIES_QUERY_KEY } from './useGetCategories';

type PutCategoryInput = {
  id: number;
  /** Partial update: only the given fields change. */
  values: Partial<CategoryFormValues>;
  successMessage?: string;
};

const putCategory = async ({ id, values }: PutCategoryInput) => {
  const response = await miBauuClient.put<{ data: Category[] }>(
    `/categories/${id}`,
    buildCategoryFormData(values)
  );
  return response.data.data[0];
};

export const usePutCategories = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['put_categories'],
    mutationFn: putCategory,
    onSuccess: (_category, { successMessage }) => {
      toast.success(successMessage ?? 'Categoría actualizada correctamente');
      // Products show the category name.
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY }),
      ]);
    },
    onError: (error) => handleError(error),
  });
};
