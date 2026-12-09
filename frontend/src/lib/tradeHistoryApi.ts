import apiClient from './api';

export interface TradeHistoryEntry {
  id: string;
  clientDateTime: string;
  pair: string;
  move: string;
  entryPoint: string | number;
  condition: string;
  exitPoint: string | null;
  pnl: string | number;
  exitTime: string | null;
}

export interface TradeHistoryListResponse {
  success: boolean;
  data: TradeHistoryEntry[];
  total: number;
  message?: string;
}

export interface TradeHistoryFile {
  id: string;
  originalName: string;
  isPublished: boolean;
  createdAt: string;
  _count: { records: number };
}

export interface TradeHistoryFilesResponse {
  success: boolean;
  data: TradeHistoryFile[];
  message?: string;
}

export interface TradeHistoryUploadResponse {
  success: boolean;
  data?: { imported: number; duplicatesSkipped: number };
  message?: string;
}

export const tradeHistoryApi = {
  getTradeHistory: async (options?: { limit?: number; offset?: number }): Promise<TradeHistoryListResponse> => {
    try {
      const response = await apiClient.get('/trade-history', { params: options });
      return response.data;
    } catch (error) {
      console.error('Error fetching trade history:', error);
      throw error;
    }
  },

  getFiles: async (): Promise<TradeHistoryFilesResponse> => {
    try {
      const response = await apiClient.get('/trade-history/files');
      return response.data;
    } catch (error) {
      console.error('Error fetching trade history files:', error);
      throw error;
    }
  },

  setFileVisibility: async (id: string, isPublished: boolean): Promise<void> => {
    try {
      await apiClient.patch(`/trade-history/files/${encodeURIComponent(id)}`, { isPublished });
    } catch (error) {
      console.error('Error updating trade history file visibility:', error);
      throw error;
    }
  },

  deleteFile: async (id: string): Promise<void> => {
    try {
      await apiClient.delete(`/trade-history/files/${encodeURIComponent(id)}`);
    } catch (error) {
      console.error('Error deleting trade history file:', error);
      throw error;
    }
  },

  uploadWorkbook: async (file: File): Promise<TradeHistoryUploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    try {
      const response = await apiClient.post('/trade-history/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    } catch (error) {
      console.error('Error uploading trade history:', error);
      throw error;
    }
  },
};

export default tradeHistoryApi;
