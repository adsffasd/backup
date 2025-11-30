import axios from 'axios';
import { useAuthStore } from '../stores/authStore';

const backendUrl = import.meta.env.VITE_API_BASE_URL || 'https://localhost:7122';

const axiosInstance = axios.create({
  baseURL: backendUrl,
});

axiosInstance.interceptors.request.use(
  (config) => {
    // Lấy token từ kho authStore
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export default axiosInstance;