import axios from 'axios';
import type { AgentStep, AnalysisSession, AuthResponse, ConversationMessage, Dataset, User } from '../types';
import { ApiError, fromResponse, OFFLINE_MESSAGE, toApiError } from './errors';

const apiUrl = import.meta.env.VITE_API_URL
  || (import.meta.env.PROD ? 'https://datapilot-app.onrender.com' : 'http://localhost:8000');

export const api = axios.create({ baseURL: apiUrl });

let handleExpiredSession = () => {};

/** AuthProvider registers here to learn that the login token is no longer valid. */
export function onSessionExpired(handler: () => void) {
  handleExpiredSession = handler;
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(undefined, (error) => {
  // A 401 from the login itself means a wrong password, not an expired session
  if (error.response?.status === 401 && error.config?.url !== '/auth/login') handleExpiredSession();
  return Promise.reject(toApiError(error));
});

export const authApi = {
  login: async (email: string, password: string): Promise<AuthResponse> =>
    (await api.post('/auth/login', new URLSearchParams({ username: email, password }))).data,

  register: async (data: { name?: string; email: string; password: string; password_confirm: string }): Promise<AuthResponse> =>
    (await api.post('/auth/register', data)).data,

  getMe: async (): Promise<User> => (await api.get('/auth/me')).data,

  updateProfile: async (data: { name: string }): Promise<User> => (await api.put('/auth/me', data)).data,

  changePassword: async (data: { current_password: string; new_password: string; new_password_confirm: string }): Promise<void> => {
    await api.put('/auth/me/password', data);
  },
};

export const sessionsApi = {
  list: async (): Promise<AnalysisSession[]> => (await api.get('/sessions')).data,

  create: async (title: string, datasetId: number): Promise<AnalysisSession> =>
    (await api.post('/sessions', { title, dataset_id: datasetId })).data,

  rename: async (id: number, title: string): Promise<AnalysisSession> =>
    (await api.put(`/sessions/${id}`, { title })).data,

  delete: async (id: number): Promise<void> => {
    await api.delete(`/sessions/${id}`);
  },

  charts: async (sessionId: number, messageId: number | string): Promise<string[]> =>
    (await api.get(`/sessions/${sessionId}/messages/${messageId}/charts`)).data.images,
};

export const datasetsApi = {
  list: async (): Promise<Dataset[]> => (await api.get('/datasets')).data,

  upload: async (file: File): Promise<number> => {
    const formData = new FormData();
    formData.append('file', file);
    return (await api.post('/data/upload', formData)).data.dataset_id;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/datasets/${id}`);
  },
};

/** The connection broke while the agent was working. The run itself goes on. */
export class ConnectionLostError extends Error {}

export const agentApi = {
  /**
   * Ask a question and receive the agent's steps while it works.
   * fetch is used because axios cannot read a stream and EventSource cannot send a login token.
   */
  analyze: async (prompt: string, sessionId: number, onStep: (step: AgentStep) => void): Promise<ConversationMessage> => {
    const formData = new FormData();
    formData.append('prompt', prompt);
    formData.append('session_id', String(sessionId));

    let response: Response;
    try {
      response = await fetch(`${apiUrl}/agent/analyze`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: formData,
      });
    } catch {
      throw new ApiError(OFFLINE_MESSAGE);
    }
    if (response.status === 401) handleExpiredSession();
    if (!response.ok || !response.body) {
      throw fromResponse(response.status, await response.json().catch(() => null));
    }

    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';
    while (true) {
      const chunk = await reader.read().catch(() => null);
      if (!chunk || chunk.done) throw new ConnectionLostError();
      buffer += chunk.value;
      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() ?? ''; // the last block may be incomplete
      for (const block of blocks) {
        const match = block.match(/^event: (\w+)\ndata: (.*)$/s);
        if (!match) continue; // keep-alive comment
        const data = JSON.parse(match[2]);
        if (match[1] === 'step') onStep(data);
        if (match[1] === 'done') return data;
        if (match[1] === 'failed') throw new Error(data.detail);
      }
    }
  },

  stop: async (sessionId: number): Promise<void> => {
    await api.post(`/agent/sessions/${sessionId}/stop`);
  },
};
