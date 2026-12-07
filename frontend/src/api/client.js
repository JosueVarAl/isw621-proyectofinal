import axios from 'axios';

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'https://d26achlui0g8wl.cloudfront.net/api'
).replace(/\/$/, '');

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('eventhub_access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry && !original.url?.includes('/auth/refresh')) {
      original._retry = true;
      const refreshToken = localStorage.getItem('eventhub_refresh_token');
      if (refreshToken) {
        try {
          if (!refreshPromise) {
            refreshPromise = axios
              .post(`${API_BASE_URL}/auth/refresh`, { refreshToken }, { withCredentials: true })
              .then((res) => {
                const { accessToken, refreshToken: nextRefresh } = res.data.data;
                localStorage.setItem('eventhub_access_token', accessToken);
                localStorage.setItem('eventhub_refresh_token', nextRefresh);
                return accessToken;
              })
              .finally(() => {
                refreshPromise = null;
              });
          }
          const newToken = await refreshPromise;
          original.headers.Authorization = `Bearer ${newToken}`;
          return api(original);
        } catch {
          localStorage.removeItem('eventhub_access_token');
          localStorage.removeItem('eventhub_refresh_token');
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
