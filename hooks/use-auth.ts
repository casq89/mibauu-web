import React from 'react';
import { miBauuClient } from '@/services/common/serviceBase';
import { loginDefaultState } from '@/utils/validation-schema';
import { handleError } from '@/utils/requests';
import { useRouter } from 'next/navigation';
import { AxiosResponse } from 'axios';
import { SessionUser } from '@/types/users';

type LoginResponse = AxiosResponse<{ token: string; user: SessionUser }>;

const clearSession = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
};

export const useAuth = () => {
  const [isLoading, setIsLoading] = React.useState(false);
  const router = useRouter();

  const login = async (data: typeof loginDefaultState) => {
    try {
      setIsLoading(true);
      const response = await miBauuClient.post<
        typeof loginDefaultState,
        LoginResponse
      >('/auth/login', data);

      if (response.data.token) {
        const { token, user } = response.data;
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
        return true;
      }
      return false;
    } catch (error) {
      return handleError(error);
    } finally {
      setIsLoading(false);
    }
  };

  // Tokens are stateless JWTs: logging out only discards the local session.
  const logout = async () => {
    clearSession();
    router.push('/login');
    return true;
  };

  /**
   * Checks the stored token against the API and returns the current user (with its
   * up-to-date role). Redirects to /login if the token is missing or no longer valid.
   */
  const verifyToken = async (): Promise<SessionUser | null> => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return null;
    }

    try {
      setIsLoading(true);
      const response = await miBauuClient.get<{ data: { user: SessionUser } }>('/auth/me', {
        headers: { Authorization: 'Bearer ' + token },
      });
      const { user } = response.data.data;
      localStorage.setItem('user', JSON.stringify(user));
      return user;
    } catch {
      clearSession();
      router.push('/login');
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  return {
    login,
    logout,
    verifyToken,
    isLoadingAuth: isLoading,
  };
};
