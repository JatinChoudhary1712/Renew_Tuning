export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'step_update' | 'tool' | 'chart' | 'table';
  content: string;
  time: Date;
  name?: string;
  runId?: string;
  description?: string;
  goal?: string;
  status?: 'started' | 'completed' | 'failed';
  vegaLite?: Record<string, unknown>[];
  tableData?: unknown;
}

export interface MessageGroup {
  kind: 'user' | 'assistant';
  messages: Message[];
}

export interface Conversation {
  id: string;
  backendId?: string;
  title: string;
  createdAt: Date;
  messages: Message[];
  needsReload?: boolean;
}

export interface ConversationGroup {
  label: string;
  conversations: Conversation[];
}

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error';
  text: string;
}

export interface SidebarConversationGroup {
  label: string;
  conversations: Array<{
    id: string;
    title: string;
    isActive: boolean;
  }>;
}
