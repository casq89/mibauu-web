import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { miBauuClient } from '../common/serviceBase';
import { Feedback, FeedbackStatus } from '@/types/feedback';
import { handleError } from '@/utils/requests';
import { FEEDBACK_STATUS_LABELS } from '@/utils/feedback';
import { FEEDBACK_QUERY_KEY } from './useGetFeedback';

type PutFeedbackStatusInput = { id: number; status: FeedbackStatus };

const putFeedbackStatus = async ({ id, status }: PutFeedbackStatusInput) => {
  const response = await miBauuClient.put<{ data: Feedback[] }>(`/feedback/${id}`, { status });
  return response.data.data[0];
};

export const usePutFeedbackStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['put_feedback_status'],
    mutationFn: putFeedbackStatus,
    onSuccess: (_feedback, { id, status }) => {
      toast.success(`Opinión #${id}: ${FEEDBACK_STATUS_LABELS[status].toLowerCase()}`);
      return queryClient.invalidateQueries({ queryKey: FEEDBACK_QUERY_KEY });
    },
    onError: (error) => handleError(error),
  });
};
