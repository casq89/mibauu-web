import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { miBauuClient } from '../common/serviceBase';
import { Order, OrderStatus } from '@/types/orders';
import { handleOrderError, ORDER_STATUS_LABELS } from '@/utils/orders';
import { PRODUCTS_QUERY_KEY } from '../products/useGetProducts';
import { METRICS_QUERY_KEY } from '../metrics/useGetMetrics';
import { ORDERS_QUERY_KEY } from './useGetOrders';

type PutOrderStatusInput = { id: number; status: OrderStatus };

const putOrderStatus = async ({ id, status }: PutOrderStatusInput) => {
  const response = await miBauuClient.put<{ data: Order[] }>(`/orders/${id}`, { status });
  return response.data.data[0];
};

export const usePutOrderStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['put_order_status'],
    mutationFn: putOrderStatus,
    onSuccess: (_order, { id, status }) => {
      toast.success(
        status === 'cancelled'
          ? `Pedido #${id} cancelado: el stock se devolvió`
          : `Pedido #${id}: ${ORDER_STATUS_LABELS[status].toLowerCase()}`
      );
      // Cancelling gives stock back to the products and takes the order out of the sales.
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ORDERS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: METRICS_QUERY_KEY }),
        status === 'cancelled' ? queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY }) : null,
      ]);
    },
    onError: (error) => handleOrderError(error),
  });
};
