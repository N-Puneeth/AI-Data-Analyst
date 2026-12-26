import axios from 'axios';
import type { AuthResponse, User, AnalysisSession, AgentStep, ConversationMessage, Dataset } from '../types';

const isProduction = import.meta.env.PROD;
const apiUrl = import.meta.env.VITE_API_URL || (isProduction ? 'https://datapilot-app.onrender.com' : 'http://localhost:8000');

export const api = axios.create({
  baseURL: apiUrl,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      // Using window.location.href to redirect is simple and works outside components
      if (window.location.pathname !== '/' && window.location.pathname !== '/auth') {
        window.location.href = '/';
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: async (email: string, password: string): Promise<AuthResponse> => {
    const formData = new URLSearchParams();
    formData.append('username', email);
    formData.append('password', password);
    const response = await api.post('/auth/login', formData, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });
    return response.data;
  },
  register: async (data: { name?: string; email: string; password: string; password_confirm: string }): Promise<AuthResponse> => {
    const response = await api.post('/auth/register', data);
    return response.data;
  },
  getMe: async (): Promise<User> => {
    const response = await api.get('/auth/me');
    return response.data;
  },
  updateProfile: async (data: { name?: string; email?: string }): Promise<User> => {
    const response = await api.put('/auth/me', data);
    return response.data;
  },
  changePassword: async (data: { current_password: string; new_password: string; new_password_confirm: string }): Promise<void> => {
    await api.put('/auth/me/password', data);
  }
};

export const sessionsApi = {
  list: async (): Promise<AnalysisSession[]> => {
    const response = await api.get('/sessions');
    return response.data;
  },
  create: async (title?: string): Promise<AnalysisSession> => {
    const response = await api.post('/sessions', { title });
    return response.data;
  },
  delete: async (id: string): Promise<void> => {
    await api.delete(`/sessions/${id}`);
  },
  charts: async (sessionId: string, messageId: string): Promise<string[]> => {
    const response = await api.get(`/sessions/${sessionId}/messages/${messageId}/charts`);
    return response.data.images;
  },
  rename: async (id: string, title: string): Promise<AnalysisSession> => {
    const response = await api.put(`/sessions/${id}`, { title });
    return response.data;
  }
};

export const agentApi = {
  /**
   * Ask a question and receive the agent's steps while it works.
   * fetch is used because axios cannot read a stream and EventSource cannot send a file or a login token.
   */
  analyze: async (
    prompt: string,
    sessionId: string,
    onStep: (step: AgentStep) => void,
    file?: File,
  ): Promise<ConversationMessage> => {
    const formData = new FormData();
    formData.append('prompt', prompt);
    formData.append('session_id', sessionId);
    if (file) formData.append('file', file);

    let response: Response;
    try {
      response = await fetch(`${apiUrl}/agent/analyze`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: formData,
      });
    } catch {
      throw new Error('Could not connect to the server.');
    }
    if (response.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/';
    }
    if (!response.ok || !response.body) {
      const body = await response.json().catch(() => null);
      throw new Error(typeof body?.detail === 'string' ? body.detail : 'The request failed. Please try again.');
    }

    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() ?? ''; // the last block may be incomplete
        for (const block of blocks) {
          const match = block.match(/^event: (\w+)\ndata: (.*)$/s);
          if (!match) continue; // keep-alive comment
          const data = JSON.parse(match[2]);
          if (match[1] === 'step') onStep(data);
          if (match[1] === 'done') return data;
          if (match[1] === 'failed') throw new AgentFailedError(data.detail);
        }
      }
    } catch (error) {
      if (error instanceof AgentFailedError) throw error;
    }
    throw new Error('The connection was lost. The agent keeps working; reload the page in a moment to see the answer.');
  },
  stop: async (sessionId: string): Promise<void> => {
    await api.post(`/agent/sessions/${sessionId}/stop`);
  }
};

class AgentFailedError extends Error {}

export const datasetsApi = {
  list: async (): Promise<Dataset[]> => {
    const response = await api.get('/datasets');
    return response.data;
  },
  upload: async (file: File): Promise<{ message: string; dataset_id: string }> => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post('/data/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return response.data;
  }
};
