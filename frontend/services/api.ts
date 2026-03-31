import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL + '/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add token
api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid, logout user
      await AsyncStorage.removeItem('auth_token');
      await AsyncStorage.removeItem('user_data');
    }
    return Promise.reject(error);
  }
);

export default api;

// Auth API
export const authAPI = {
  register: (data: { name: string; email: string; password: string; phone?: string }) =>
    api.post('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
};

// Group API
export const groupAPI = {
  create: (data: any) => api.post('/groups', data),
  getAll: () => api.get('/groups'),
  getById: (id: string) => api.get(`/groups/${id}`),
  update: (id: string, data: any) => api.put(`/groups/${id}`, data),
  join: (id: string) => api.post(`/groups/${id}/join`),
};

// Expense API
export const expenseAPI = {
  create: (data: any) => api.post('/expenses', data),
  getAll: (params?: { group_id?: string; status?: string }) =>
    api.get('/expenses', { params }),
  review: (id: string, data: { status: string; rejection_reason?: string }) =>
    api.put(`/expenses/${id}/review`, data),
};

// Analytics API
export const analyticsAPI = {
  getDashboard: () => api.get('/analytics/dashboard'),
  getGroupStats: (groupId: string) => api.get(`/analytics/groups/${groupId}`),
};

// Notification API
export const notificationAPI = {
  getAll: (unread_only?: boolean) =>
    api.get('/notifications', { params: { unread_only } }),
  markAsRead: (id: string) => api.put(`/notifications/${id}/read`),
};
