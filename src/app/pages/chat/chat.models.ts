export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  time: Date;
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
    subtitle: string;
    isActive: boolean;
  }>;
}
