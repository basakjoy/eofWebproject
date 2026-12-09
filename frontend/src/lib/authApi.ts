import apiClient from './api';
import {
  AuthUserInput,
  normalizeAuthUser,
  persistAuthSession,
  clearAuthSession,
  toAuthUser,
} from './authUtils';
import { User } from '@/types';

export const authApi = {
  // Register new user
  register: async (data: {
    name: string;
    username: string;
    email: string;
    password: string;
    phone?: string;
    userType?: 'user' | 'investor';
  }) => {
    try {
      const response = await apiClient.post('/auth/register', data);
      return response.data;
    } catch (error) {
      console.error('Error registering user:', error);
      throw error;
    }
  },

  updatePhone: async (userId: string, phone: string) => {
    try {
      const response = await apiClient.put(`/users/${userId}`, { phone });
      return response.data;
    } catch (error) {
      console.error('Error updating user phone:', error);
      throw error;
    }
  },

  // Login user
  login: async (data: { identifier: string; password: string }) => {
    try {
      const response = await apiClient.post('/auth/login', data);
      return response.data;
    } catch (error) {
      console.error('Error logging in user:', error);
      throw error;
    }
  },

  requestPasswordReset: async (email: string) => {
    const response = await apiClient.post('/auth/forgot-password', { email });
    return response.data;
  },

  resetPassword: async (data: { token: string; password: string }) => {
    const response = await apiClient.post('/auth/reset-password', data);
    return response.data;
  },

  // Logout user (client-side)
  logout: () => {
    clearAuthSession();
  },

  // Get current user from storage
  getCurrentUser: (): User | null => {
    const user = localStorage.getItem('user');
    return user ? normalizeAuthUser(JSON.parse(user)) : null;
  },

  // Set user data after login
  setUserData: (userData: Record<string, unknown>) => {
    localStorage.setItem('user', JSON.stringify(normalizeAuthUser(userData)));
  },

  // Save token and normalized user together
  saveSession: (token: string, userData: AuthUserInput) => {
    persistAuthSession(token, toAuthUser(userData));
  },

  // Get stored token
  getToken: () => localStorage.getItem('token'),
};
