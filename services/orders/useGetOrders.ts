import { useQuery } from '@tanstack/react-query';
import { miBauuClient } from '../common/serviceBase';
import { Order } from '@/types/orders';

export const ORDERS_QUERY_KEY = ['orders'];

const getOrders = async () => {
  const response = await miBauuClient.get<{ data: Order[] }>('/orders');
  return response.data.data;
};

/** Newest first. Refetched every minute so new orders from the app show up on their own. */
export const useGetOrders = () =>
  useQuery({
    queryKey: ORDERS_QUERY_KEY,
    queryFn: getOrders,
    refetchInterval: 60_000,
  });
