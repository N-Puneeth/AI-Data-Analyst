import { useEffect, useState, type ReactNode } from 'react';
import { authApi, onSessionExpired } from '../services/api';
import type { ApiError } from '../services/errors';
import type { User } from '../types';
import { AuthContext, type AuthContextValue } from './auth';

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthContextValue['status']>(() => localStorage.getItem('token') ? 'loading' : 'signedOut');
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    onSessionExpired(() => {
      localStorage.removeItem('token');
      setUser(null);
      setSessionExpired(true);
      setStatus('signedOut');
    });
  }, []);

  useEffect(() => {
    if (status !== 'loading') return;
    authApi.getMe()
      .then((me) => {
        setUser(me);
        setStatus('signedIn');
      })
      .catch((error: ApiError) => {
        // A 401 was already handled above. Any other problem says nothing about the login, so keep it.
        if (error.status !== 401) setStatus('unreachable');
      });
  }, [status]);

  const signIn = async (email: string, password: string) => {
    const response = await authApi.login(email, password);
    localStorage.setItem('token', response.access_token);
    setUser(response.user);
    setSessionExpired(false);
    setStatus('signedIn');
  };

  const signOut = () => {
    localStorage.removeItem('token');
    window.location.assign('/'); // a full reload also clears all data in memory
  };

  return (
    <AuthContext.Provider value={{ user, status, sessionExpired, signIn, signOut, retry: () => setStatus('loading'), setUser }}>
      {children}
    </AuthContext.Provider>
  );
}
