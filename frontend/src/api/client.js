import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5001';

export const api = axios.create({
  baseURL: `${API_BASE}/api`,
  timeout: 120000
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('taskflow_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const reqUrl = String(err.config?.url || '');
    const isAuthAttempt =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/register') ||
      reqUrl.includes('/auth/change-password');

    if (err.response?.status === 401 && !isAuthAttempt) {
      localStorage.removeItem('taskflow_token');
      localStorage.removeItem('taskflow_user');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('taskflow:unauthorized'));
      }
    }
    return Promise.reject(err);
  }
);
