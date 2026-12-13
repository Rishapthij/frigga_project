import React, { createContext, useContext, useEffect, useState } from 'react';
import api, { SESSION_EXPIRED_EVENT, SESSION_TOKEN_KEY } from '../services/api.js';

const AuthContext = createContext(null);

export const dashboards = {
  student: { path: '/student', label: 'Student' },
  staff: { path: '/staff', label: 'Lab staff' },
  admin: { path: '/admin', label: 'Admin' },
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(() => Boolean(localStorage.getItem(SESSION_TOKEN_KEY)));
  const [sessionError, setSessionError] = useState('');
  const [restoreAttempt, setRestoreAttempt] = useState(0);

  useEffect(() => {
    function clearUser() {
      setUser(null);
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, clearUser);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, clearUser);
  }, []);

  useEffect(() => {
    if (!localStorage.getItem(SESSION_TOKEN_KEY)) {
      setCheckingSession(false);
      return;
    }

    const controller = new AbortController();

    async function restoreSession() {
      try {
        const { data } = await api.get('/auth/me', { signal: controller.signal });
        if (!controller.signal.aborted) setUser(data.user);
      } catch (error) {
        if (!controller.signal.aborted && error.response?.status !== 401) {
          setSessionError('LabFix could not verify your saved session. Try again or sign in again.');
        }
      } finally {
        if (!controller.signal.aborted) setCheckingSession(false);
      }
    }

    restoreSession();
    return () => controller.abort();
  }, [restoreAttempt]);

  async function signIn(credentials) {
    const { data } = await api.post('/auth/login', credentials);
    localStorage.setItem(SESSION_TOKEN_KEY, data.token);
    setUser(data.user);
  }

  function signOut() {
    localStorage.removeItem(SESSION_TOKEN_KEY);
    setUser(null);
    setSessionError('');
  }

  function retrySession() {
    setCheckingSession(true);
    setSessionError('');
    setRestoreAttempt((attempt) => attempt + 1);
  }

  return (
    <AuthContext.Provider value={{ user, checkingSession, sessionError, signIn, signOut, retrySession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
