import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { miBauuClient } from '../common/serviceBase';
import { MetricRange, SalesMetrics } from '@/types/metrics';

export const METRICS_QUERY_KEY = ['metrics'];

const getMetrics = async (range: MetricRange) => {
  const response = await miBauuClient.get<{ data: SalesMetrics }>('/metrics', { params: { range } });
  return response.data.data;
};

/**
 * Sales metrics of the range, refetched every minute. While another range loads, the
 * previous data stays on screen (`isPlaceholderData`) so the charts do not jump.
 */
export const useGetMetrics = (range: MetricRange) =>
  useQuery({
    queryKey: [...METRICS_QUERY_KEY, range],
    queryFn: () => getMetrics(range),
    refetchInterval: 60_000,
    placeholderData: keepPreviousData,
  });
