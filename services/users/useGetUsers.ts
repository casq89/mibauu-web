import { useQuery } from '@tanstack/react-query';
import { miBauuClient } from '../common/serviceBase';
import { User } from '@/types/users';

export const USERS_QUERY_KEY = ['users'];

const getUsers = async () => {
  const response = await miBauuClient.get<{ data: User[] }>('/users');
  return response.data.data;
};

/** Admin only: pass `enabled: false` for other roles so the request is not sent. */
export const useGetUsers = ({ enabled = true } = {}) =>
  useQuery({
    queryKey: USERS_QUERY_KEY,
    queryFn: getUsers,
    enabled,
  });
