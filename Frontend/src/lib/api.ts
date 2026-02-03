// src/lib/api.ts
import axios, { 
  type AxiosInstance, 
  AxiosError, 
  type InternalAxiosRequestConfig 
} from 'axios';

const BASE_URL = 'http://localhost:8000/api';


// Extend InternalAxiosRequestConfig untuk properti custom _retry
interface CustomAxiosRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Request Interceptor
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem('accessToken');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response Interceptor
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as CustomAxiosRequestConfig;

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = localStorage.getItem('refreshToken');

      if (refreshToken) {
        try {
          // UPDATE PATH DISINI: Tambahkan /core/
          const { data } = await axios.post<{ access: string }>(
            `${BASE_URL}/core/auth/refresh/`, 
            { refresh: refreshToken }
          );

          localStorage.setItem('accessToken', data.access);
          
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${data.access}`;
          }
          
          return api(originalRequest);
        } catch (refreshError) {
          console.error("Session expired", refreshError);
          localStorage.clear();
          window.location.href = '/login';
        }
      } else {
        localStorage.clear();
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;