import { useQuery } from '@tanstack/react-query';
import { miBauuClient } from '../common/serviceBase';
import { Product } from '@/types/products';

export const PRODUCTS_QUERY_KEY = ['products'];

const getProducts = async () => {
  const response = await miBauuClient.get<{ data: Product[] }>('/products');
  return response.data.data;
};

/** Errors are not swallowed: the screen shows an error state with a retry button. */
export const useGetProducts = () =>
  useQuery({
    queryKey: PRODUCTS_QUERY_KEY,
    queryFn: getProducts,
  });
