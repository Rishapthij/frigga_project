import axios from 'axios';

export const SESSION_TOKEN_KEY = 'labfix.token';
export const SESSION_EXPIRED_EVENT = 'labfix:session-expired';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL?.trim()
    || (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api'),
  allowAbsoluteUrls: false,
  headers: { Accept: 'application/json' },
});

api.interceptors.request.use((config) => {
  if (config.url !== '/auth/login' && config.url !== '/auth/register') {
    const token = localStorage.getItem(SESSION_TOKEN_KEY);
    if (token) config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

api.interceptors.response.use((response) => response, (error) => {
  const token = localStorage.getItem(SESSION_TOKEN_KEY);
  const sentToken = error.config?.headers.get('Authorization');
  // A failed login or a response to an older token must leave the current session alone.
  if (error.response?.status === 401 && token && sentToken === `Bearer ${token}`) {
    localStorage.removeItem(SESSION_TOKEN_KEY);
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }
  return Promise.reject(error);
});

export function getApiErrorMessage(error, fallback) {
  const status = error.response?.status;
  if (status >= 400 && status < 500 && typeof error.response.data?.message === 'string') {
    return error.response.data.message;
  }
  return fallback;
}

export default api;
