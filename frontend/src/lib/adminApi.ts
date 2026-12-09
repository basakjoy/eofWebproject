
import apiClient from './api';

export const adminApi = {
  // Dashboard Stats
  getDashboardStats: async () => {
    try {
      const response = await apiClient.get('/admin/dashboard/stats');
      return response.data;
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      throw error;
    }
  },

  // Users Management
  getAllUsers: async (options?: { limit?: number; offset?: number; category?: 'members'; search?: string }) => {
    try {
      const response = await apiClient.get('/admin/users', { params: options });
      return response.data;
    } catch (error) {
      console.error('Error fetching users:', error);
      throw error;
    }
  },

  getUser: async (userId: string) => {
    try {
      const response = await apiClient.get(`/admin/users/${userId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching user:', error);
      throw error;
    }
  },

  createUser: async (userData: {
    username: string;
    email: string;
    phone?: string;
    password: string;
    name: string;
    role?: 'user' | 'investor' | 'premium' | 'admin' | 'trader' | 'super_admin' | 'marketing_admin' | 'signal_admin' | 'content_admin' | 'analyst';
    permissions?: string[];
  }) => {
    try {
      const response = await apiClient.post('/admin/users', userData);
      return response.data;
    } catch (error) {
      console.error('Error creating user:', error);
      throw error;
    }
  },

  updateUser: async (
    userId: string,
    data: { name?: string; username?: string; phone?: string; role?: string; permissions?: string[]; status?: string; passwordConfirm?: string }
  ) => {
    try {
      const response = await apiClient.put(`/admin/users/${userId}`, data);
      return response.data;
    } catch (error) {
      console.error('Error updating user:', error);
      throw error;
    }
  },

  deleteUser: async (userId: string) => {
    try {
      const response = await apiClient.delete(`/admin/users/${userId}`);
      return response.data;
    } catch (error) {
      console.error('Error deleting user:', error);
      throw error;
    }
  },

  // Admin Logs
  getAdminLogs: async (options?: {
    adminId?: string;
    action?: string;
    limit?: number;
    offset?: number;
  }) => {
    try {
      const response = await apiClient.get('/admin/logs', { params: options });
      return response.data;
    } catch (error) {
      console.error('Error fetching admin logs:', error);
      throw error;
    }
  },

  logAdminAction: async (data: {
    adminId: string;
    action: string;
    targetId?: string;
    targetType?: string;
    changes?: Record<string, unknown>;
    reason?: string;
    ipAddress?: string;
  }) => {
    try {
      const response = await apiClient.post('/admin/logs', data);
      return response.data;
    } catch (error) {
      console.error('Error logging admin action:', error);
      throw error;
    }
  },

  // Withdrawals
  getAllWithdrawals: async (options?: {
    status?: string;
    userId?: string;
    limit?: number;
    offset?: number;
  }) => {
    try {
      const response = await apiClient.get('/withdrawals', { params: options });
      return response.data;
    } catch (error) {
      console.error('Error fetching withdrawals:', error);
      throw error;
    }
  },

  getWithdrawal: async (withdrawalId: string) => {
    try {
      const response = await apiClient.get(`/withdrawals/${withdrawalId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching withdrawal:', error);
      throw error;
    }
  },

  updateWithdrawalStatus: async (withdrawalId: string, status: string) => {
    try {
      const actionByStatus: Record<string, string> = {
        approved: 'approve',
        rejected: 'reject',
        completed: 'complete',
      };
      const action = actionByStatus[status.toLowerCase()];
      if (!action) {
        throw new Error(`Unsupported withdrawal status: ${status}`);
      }
      const response = await apiClient.put(`/withdrawals/${withdrawalId}/${action}`);
      return response.data;
    } catch (error) {
      console.error('Error updating withdrawal status:', error);
      throw error;
    }
  },

  // Signals
  getAllSignals: async (options?: { limit?: number; offset?: number; status?: string }) => {
    try {
      const response = await apiClient.get('/signals', { params: options });
      return response.data;
    } catch (error) {
      console.error('Error fetching signals:', error);
      throw error;
    }
  },

  getSignal: async (signalId: string) => {
    try {
      const response = await apiClient.get(`/signals/${signalId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching signal:', error);
      throw error;
    }
  },

  createSignal: async (data: {
    pair: string;
    type: 'BUY' | 'SELL';
    entryPrice: number;
    takeProfit: number;
    stopLoss: number;
    reliability?: number;
  }) => {
    try {
      const response = await apiClient.post('/signals', data);
      return response.data;
    } catch (error) {
      console.error('Error creating signal:', error);
      throw error;
    }
  },

  updateSignal: async (
    signalId: string,
    data: { status?: string; reliability?: number }
  ) => {
    try {
      const response = await apiClient.put(`/signals/${signalId}`, data);
      return response.data;
    } catch (error) {
      console.error('Error updating signal:', error);
      throw error;
    }
  },

  // Analysis
  getAllAnalysis: async (options?: {
    type?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }) => {
    try {
      const response = await apiClient.get('/analysis', { params: options });
      return response.data;
    } catch (error) {
      console.error('Error fetching analysis:', error);
      throw error;
    }
  },

  getAnalysis: async (analysisId: string) => {
    try {
      const response = await apiClient.get(`/analysis/${analysisId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching analysis:', error);
      throw error;
    }
  },

  // Notifications
  getAllNotifications: async (options?: { limit?: number; offset?: number }) => {
    try {
      const response = await apiClient.get('/notifications', { params: options });
      return response.data;
    } catch (error) {
      console.error('Error fetching notifications:', error);
      throw error;
    }
  },

  markNotificationAsRead: async (notificationId: string) => {
    try {
      const response = await apiClient.put(`/notifications/${notificationId}/read`, {});
      return response.data;
    } catch (error) {
      console.error('Error marking notification as read:', error);
      throw error;
    }
  },

  // Articles
  getAllArticles: async (options?: { limit?: number; offset?: number; published?: string }) => {
    try {
      const response = await apiClient.get('/blog', { params: { ...options, published: options?.published ?? 'all' } });
      return response.data;
    } catch (error) {
      console.error('Error fetching articles:', error);
      throw error;
    }
  },

  createArticle: async (data: {
    title: string;
    content: string;
    excerpt?: string;
    category?: string;
    keywords?: string;
    published?: boolean;
    authorId?: string;
  }) => {
    try {
      const response = await apiClient.post('/blog', data);
      return response.data;
    } catch (error) {
      console.error('Error creating article:', error);
      throw error;
    }
  },

  updateArticle: async (
    articleId: string,
    data: {
      title?: string;
      content?: string;
      excerpt?: string;
      published?: boolean;
      category?: string;
      keywords?: string;
    }
  ) => {
    try {
      const response = await apiClient.put(`/blog/${articleId}`, data);
      return response.data;
    } catch (error) {
      console.error('Error updating article:', error);
      throw error;
    }
  },

  deleteArticle: async (articleId: string) => {
    try {
      const response = await apiClient.delete(`/blog/${articleId}`);
      return response.data;
    } catch (error) {
      console.error('Error deleting article:', error);
      throw error;
    }
  },
};

export default adminApi;
