import { createContext, useContext, useEffect, useState } from 'react';
import apiClient, { apiErrorMessage } from '../services/apiClient.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const interceptor = apiClient.interceptors.response.use(undefined, (error) => {
      if (error.response?.status === 401 && !['/auth/login', '/auth/register'].includes(error.config?.url)) {
        setSession({ status: 'guest' });
      }
      return Promise.reject(error);
    });

    apiClient.get('/auth/me', { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setSession({ status: 'authenticated', user: data.data.user });
    }).catch((error) => {
      if (controller.signal.aborted) return;
      setSession(error.response?.status === 401 ? { status: 'guest' } : {
        status: 'unavailable',
        message: apiErrorMessage(error, 'Could not connect to Stockroom.'),
      });
    });

    return () => {
      controller.abort();
      apiClient.interceptors.response.eject(interceptor);
    };
  }, [attempt]);

  function retry() {
    setSession({ status: 'loading' });
    setAttempt((current) => current + 1);
  }

  async function authenticate(mode, credentials) {
    const { data } = await apiClient.post(`/auth/${mode}`, credentials);
    setSession({ status: 'authenticated', user: data.data.user });
  }

  async function signOut() {
    await apiClient.post('/auth/logout');
    setSession({ status: 'guest' });
  }

  async function updateProfile(fields) {
    const { data } = await apiClient.patch('/auth/me', fields);
    setSession((current) => current.user?.id === data.data.user.id ? { ...current, user: data.data.user } : current);
    return data.data.user;
  }

  return <AuthContext.Provider value={{ ...session, retry, authenticate, signOut, updateProfile }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
