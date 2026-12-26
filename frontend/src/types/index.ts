export interface User {
  id: string;
  name?: string;
  email: string;
  is_active: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface AnalysisSession {
  id: string;
  title?: string;
  status: string;
  dataset_id?: string;
  messages: ConversationMessage[];
  created_at: string;
  updated_at: string;
}

export interface AgentStep {
  id: number;
  name: string;
  title: string;
  detail: string;
  status: 'running' | 'done' | 'problem';
  seconds?: number;
  tokens?: number;
}

export interface AgentRun {
  steps: AgentStep[];
  attempts: { code: string; problem: string | null }[];
  output: string;
  input_tokens: number;
  output_tokens: number;
  seconds: number;
}

export interface ConversationMessage {
  id: string;
  role: 'user' | 'ai' | 'error' | 'system';
  content: string;
  generated_code?: string;
  execution_status?: string;
  run?: AgentRun | null;
  chart_count?: number;
  created_at: string;
}

export interface Dataset {
  id: string;
  name: string;
  original_filename: string;
  file_format: string;
  file_size: number;
  row_count?: number;
  col_count?: number;
  status: string;
  created_at: string;
}
