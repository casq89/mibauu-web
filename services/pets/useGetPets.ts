import { useQuery } from '@tanstack/react-query';
import { miBauuClient } from '../common/serviceBase';
import { Pet } from '@/types/pets';

export const PETS_QUERY_KEY = ['pets'];

const getPets = async () => {
  const response = await miBauuClient.get<{ data: Pet[] }>('/pets');
  return response.data.data;
};

/** Newest first. Read-only: pets are created and edited by the customers in the app. */
export const useGetPets = () =>
  useQuery({
    queryKey: PETS_QUERY_KEY,
    queryFn: getPets,
  });
