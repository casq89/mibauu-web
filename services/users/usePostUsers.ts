import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { miBauuClient } from '../common/serviceBase';
import { User, UserFormValues } from '@/types/users';
import { handleUserError, toUserBody } from '@/utils/users';
import { USERS_QUERY_KEY } from './useGetUsers';

const postUser = async (values: UserFormValues) => {
  const response = await miBauuClient.post<{ data: User[] }>('/users', toUserBody(values));
  return response.data.data[0];
};

export const usePostUsers = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['post_users'],
    mutationFn: postUser,
    onSuccess: () => {
      toast.success('Usuario creado correctamente');
      return queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
    },
    onError: (error) => handleUserError(error),
  });
};
