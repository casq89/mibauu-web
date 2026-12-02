import { useQuery } from '@tanstack/react-query';
import { miBauuClient } from '../common/serviceBase';
import { Feedback } from '@/types/feedback';

export const FEEDBACK_QUERY_KEY = ['feedback'];

const getFeedback = async () => {
  const response = await miBauuClient.get<{ data: Feedback[] }>('/feedback');
  return response.data.data;
};

/** Newest first. Refetched every minute so new answers from the app show up on their own. */
export const useGetFeedback = () =>
  useQuery({
    queryKey: FEEDBACK_QUERY_KEY,
    queryFn: getFeedback,
    refetchInterval: 60_000,
  });
