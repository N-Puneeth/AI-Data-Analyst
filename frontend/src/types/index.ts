export interface User {
  id: number;
  name?: string | null;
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
  id: number;
  title: string;
  status: string;
  dataset_id: number | null;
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
  id: number | string; // a string only until the server has saved the message
  role: 'user' | 'ai' | 'error' | 'system';
  content: string | null;
  generated_code?: string | null;
  execution_status?: string | null;
  run?: AgentRun | null;
  chart_count?: number;
  created_at: string;
}

export interface DatasetColumn {
  name: string;
  type: 'number' | 'date' | 'text';
  unique_values: number | null;
  missing: number;
}

export interface Dataset {
  id: number;
  name: string;
  row_count: number | null;
  col_count: number | null;
  columns: DatasetColumn[];
  created_at: string;
}
