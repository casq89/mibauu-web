import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { miBauuClient } from '../common/serviceBase';
import { User, UserFormValues } from '@/types/users';
import { handleUserError, toUserBody } from '@/utils/users';
import { USERS_QUERY_KEY } from './useGetUsers';

type PutUserInput = {
  id: number;
  /** Partial update: only the given fields change; an empty password keeps the current one. */
  values: Partial<UserFormValues>;
  /** Toast shown on success (null = no toast). */
  successMessage?: string | null;
};

const putUser = async ({ id, values }: PutUserInput) => {
  const response = await miBauuClient.put<{ data: User[] }>(`/users/${id}`, toUserBody(values));
  return response.data.data[0];
};

export const usePutUsers = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['put_users'],
    mutationFn: putUser,
    onSuccess: (_user, { successMessage }) => {
      if (successMessage !== null) {
        toast.success(successMessage ?? 'Usuario actualizado correctamente');
      }
      return queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
    },
    onError: (error) => handleUserError(error),
  });
};
