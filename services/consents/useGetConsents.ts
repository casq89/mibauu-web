import { useQuery } from '@tanstack/react-query';
import { miBauuClient } from '../common/serviceBase';
import { Consent } from '@/types/consents';

export const CONSENTS_QUERY_KEY = ['consents'];

const getConsents = async () => {
  const response = await miBauuClient.get<{ data: Consent[] }>('/consents');
  return response.data.data;
};

/** Errors are not swallowed: the screen shows an error state with a retry button. */
export const useGetConsents = () =>
  useQuery({
    queryKey: CONSENTS_QUERY_KEY,
    queryFn: getConsents,
  });
