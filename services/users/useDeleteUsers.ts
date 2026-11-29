import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { miBauuClient } from '../common/serviceBase';
import { handleUserError } from '@/utils/users';
import { USERS_QUERY_KEY } from './useGetUsers';

const deleteUser = async (id: number) => {
  await miBauuClient.delete(`/users/${id}`);
};

export const useDeleteUsers = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['delete_users'],
    mutationFn: deleteUser,
    onSuccess: () => {
      toast.success('Usuario eliminado correctamente');
      return queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
    },
    onError: (error) => handleUserError(error),
  });
};
