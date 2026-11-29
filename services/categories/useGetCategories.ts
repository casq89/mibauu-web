import { useQuery } from '@tanstack/react-query';
import { miBauuClient } from '../common/serviceBase';
import { Category } from '@/types/categories';

export const CATEGORIES_QUERY_KEY = ['categories'];

const getCategories = async () => {
  const response = await miBauuClient.get<{ data: Category[] }>('/categories');
  return response.data.data;
};

/** Errors are not swallowed: the screen shows an error state with a retry button. */
export const useGetCategories = () =>
  useQuery({
    queryKey: CATEGORIES_QUERY_KEY,
    queryFn: getCategories,
  });
