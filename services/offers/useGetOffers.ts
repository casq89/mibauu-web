import { useQuery } from '@tanstack/react-query';
import { miBauuClient } from '../common/serviceBase';
import { Offer } from '@/types/Offers';

export const OFFERS_QUERY_KEY = ['offers'];

const getOffers = async () => {
  const response = await miBauuClient.get<{ data: Offer[] }>('/offers');
  return response.data.data;
};

/** Errors are not swallowed: the screen shows an error state with a retry button. */
export const useGetOffers = () =>
  useQuery({
    queryKey: OFFERS_QUERY_KEY,
    queryFn: getOffers,
  });
