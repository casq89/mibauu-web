import axios from 'axios';

// The API lives in this same Next.js app (app/api), so requests are same-origin.
export const miBauuClient = axios.create({
  baseURL: '/api',
});

// Attach the admin token to every request (unless the caller set its own header).
miBauuClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined' && !config.headers.Authorization) {
    const token = localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Expired or invalid session: clear it and go back to the login page.
// Auth endpoints are excluded (a failed login must show its own error).
miBauuClient.interceptors.response.use(undefined, (error) => {
  if (
    typeof window !== 'undefined' &&
    axios.isAxiosError(error) &&
    error.response?.status === 401 &&
    !error.config?.url?.startsWith('/auth/')
  ) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.assign('/login');
  }
  return Promise.reject(error);
});
