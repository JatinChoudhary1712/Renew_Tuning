import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppStateService } from '../../shared/app-state.service';
import { ChatApiService } from '../../shared/api/chat-api.service';
import {
  ApiConversation,
  ApiConversationDetail,
  ApiMessage,
  ConversationChatEntry,
  CreateConversationResponse,
  StreamHandle,
  UpdateConversationRequest,
  WorkflowReference
} from '../../shared/api/types';
import { Conversation, ConversationGroup, Message, ToastMessage } from './chat.models';

interface SendHooks {
  onUserMessageAdded?: () => void;
  onChunk?: () => void;
  onAssistantMessageAdded?: () => void;
}

@Injectable()
export class ChatStateService {
  private readonly appState = inject(AppStateService);
  private readonly chatApi = inject(ChatApiService);

  readonly sidebarLoading = signal(true);
  readonly conversationLoading = signal(false);
  readonly streaming = signal(false);
  readonly streamingConversationId = signal<string | null>(null);
  readonly conversations = signal<Conversation[]>([]);
  readonly activeConversationId = signal<string | null>(null);
  readonly toasts = signal<ToastMessage[]>([]);
  readonly typingText = signal('');

  private currentStream?: StreamHandle;
  private readonly workflowName = 'chat_agent';
  private readonly workflowReference: WorkflowReference = {
    workflowId: '6940cd95469a2e06fe65b185',
    name: 'Chat Assistant',
    value: 'chat_agent'
  };

  readonly activeConversation = computed<Conversation | null>(() => {
    const id = this.activeConversationId();
    if (!id) {
      return null;
    }

    return this.conversations().find((conv) => conv.id === id) ?? null;
  });

  // Backend ids are reliable for persisted chats, but local drafts still need
  // stable temporary ids for trackBy/menu/copy state before the first save.
  private createLocalId(prefix: 'conversation' | 'message'): string {
    const webCrypto = globalThis.crypto;
    if (webCrypto && typeof webCrypto.randomUUID === 'function') {
      return `${prefix}:${webCrypto.randomUUID()}`;
    }

    return `${prefix}:${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  async loadConversationHistory(): Promise<void> {
    this.sidebarLoading.set(true);

    try {
      const response = await firstValueFrom(this.chatApi.listConversations());
      const remoteConversations = response.data.chats.aiConversations
        .map((conversation) => this.mapConversationSummary(conversation))
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

      this.conversations.set(remoteConversations);
    } catch {
      this.conversations.set([]);
      this.showToast('Failed to load conversations.', 'error');
    } finally {
      this.sidebarLoading.set(false);
    }
  }

  openFreshChat(): void {
    this.conversations.update((list) =>
      list.filter((conversation) => conversation.backendId || conversation.messages.length > 0)
    );
    this.activeConversationId.set(null);
  }

  getFilteredConversations(query: string): Conversation[] {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return this.conversations();
    }

    return this.conversations().filter((conversation) =>
      conversation.title.toLowerCase().includes(normalized)
    );
  }

  getGroupedConversations(query: string): ConversationGroup[] {
    const groups = new Map<string, Conversation[]>();

    for (const conversation of this.getFilteredConversations(query)) {
      const label = this.getConversationGroupLabel(conversation.createdAt);
      const existing = groups.get(label);
      if (existing) {
        existing.push(conversation);
      } else {
        groups.set(label, [conversation]);
      }
    }

    return Array.from(groups.entries()).map(([label, conversations]) => ({
      label,
      conversations
    }));
  }

  async selectConversation(id: string): Promise<void> {
    this.activeConversationId.set(id);

    const conversation = this.conversations().find((conv) => conv.id === id);
    if (!conversation?.backendId || this.streamingConversationId() === id) {
      return;
    }

    this.conversationLoading.set(true);

    try {
      const response = await firstValueFrom(this.chatApi.getConversationById(conversation.backendId));
      const detail = response.data;

      this.conversations.update((list) =>
        list.map((item) =>
          item.id === id
            ? {
                ...item,
                title: detail.name || item.title,
                createdAt: new Date(detail.updatedAt || detail.createdAt || item.createdAt),
                messages: this.mapApiMessages(detail.chats),
                needsReload: false
              }
            : item
        )
      );
    } catch {
      this.showToast('Failed to load chat.', 'error');
    } finally {
      this.conversationLoading.set(false);
    }
  }

  async deleteConversation(id: string): Promise<void> {
    const conversation = this.conversations().find((conv) => conv.id === id);
    if (!conversation) {
      return;
    }

    if (conversation.backendId) {
      try {
        await firstValueFrom(this.chatApi.deleteConversation(conversation.backendId));
      } catch {
        this.showToast('Failed to delete chat.', 'error');
        return;
      }
    }

    const updated = this.conversations().filter((conv) => conv.id !== id);
    this.conversations.set(updated);

    if (this.activeConversationId() === id) {
      if (updated.length) {
        await this.selectConversation(updated[0].id);
      } else {
        this.activeConversationId.set(null);
      }
    }

    this.showToast('Chat deleted.');
  }

  async sendMessage(text: string, hooks: SendHooks = {}): Promise<void> {
    const trimmed = text.trim();
    if (!trimmed) {
      return;
    }

    let conversation = this.activeConversation();
    if (!conversation) {
      conversation = this.createConversation('New conversation');
      this.activeConversationId.set(conversation.id);
    }

    try {
      await this.ensureRemoteConversation(conversation, this.truncateTitle(trimmed));
    } catch {
      return;
    }

    conversation.messages.push({
      id: this.createLocalId('message'),
      role: 'user',
      content: trimmed,
      time: new Date()
    });

    if (!conversation.title || conversation.title === 'New conversation') {
      conversation.title = this.truncateTitle(trimmed);
    }

    hooks.onUserMessageAdded?.();
    this.streamConversation(conversation, hooks);
  }

  abortStream(): void {
    this.currentStream?.abort();
    this.currentStream = undefined;
    this.streaming.set(false);
    this.streamingConversationId.set(null);
    this.typingText.set('');
  }

  private createConversation(title: string): Conversation {
    const id = this.createLocalId('conversation');
    const conversation: Conversation = {
      id,
      title,
      createdAt: new Date(),
      messages: [],
      needsReload: false
    };

    this.conversations.update((list) => [conversation, ...list]);
    return conversation;
  }

  private truncateTitle(text: string): string {
    const trimmed = text.trim();
    if (trimmed.length <= 36) {
      return trimmed;
    }

    return `${trimmed.slice(0, 36)}...`;
  }

  private streamConversation(conversation: Conversation, hooks: SendHooks): void {
    this.streaming.set(true);
    this.streamingConversationId.set(conversation.id);
    this.typingText.set('');

    const prompt = conversation.messages[conversation.messages.length - 1]?.content ?? '';
    this.currentStream = this.chatApi.streamAssistantResponse(
      {
        conversationId: conversation.backendId,
        chat: this.buildChatPayload(conversation),
        workflow_name: this.workflowName,
        messages: conversation.messages.map((message) => ({
          role: message.role,
          content: message.content
        }))
      },
      {
        onChunk: (chunk) => {
          this.typingText.update((value) => value + chunk);
          hooks.onChunk?.();
        },
        onDone: (fullText) => {
          void this.finishStream(conversation!.id, prompt, fullText, hooks);
        },
        onError: () => {
          this.streaming.set(false);
          this.streamingConversationId.set(null);
          this.typingText.set('');
          this.currentStream = undefined;
          // A failed stream should not automatically drop the user prompt. We
          // try to persist the partial state so reopening the chat is still consistent.
          void this.handleStreamFailure(conversation!.id);
        }
      }
    );

    void this.currentStream.completed.catch(() => undefined);
  }

  private async finishStream(
    chatId: string,
    prompt: string,
    response: string,
    hooks: SendHooks
  ): Promise<void> {
    this.currentStream = undefined;
    this.streaming.set(false);
    this.streamingConversationId.set(null);

    const conversation = this.conversations().find((conv) => conv.id === chatId);
    if (!conversation) {
      this.typingText.set('');
      return;
    }

    if (conversation.title === 'New conversation' && conversation.messages.length === 1) {
      conversation.title = this.truncateTitle(prompt);
    }

    conversation.messages.push({
      id: this.createLocalId('message'),
      role: 'assistant',
      content: response,
      time: new Date()
    });
    this.typingText.set('');
    hooks.onAssistantMessageAdded?.();

    try {
      await this.syncConversationUpdate(conversation);
      // Usage should only move after the backend accepts the updated conversation.
      this.appState.incrementCurrentUserUsage();
      conversation.needsReload = false;
    } catch {
      conversation.needsReload = true;
      this.showToast('Failed to save chat changes.', 'error');
      if (conversation.backendId) {
        await this.selectConversation(conversation.id);
      }
    }
  }

  private async handleStreamFailure(chatId: string): Promise<void> {
    const conversation = this.conversations().find((conv) => conv.id === chatId);
    if (!conversation) {
      this.showToast('Failed to stream assistant response.', 'error');
      return;
    }

    try {
      if (conversation.backendId) {
        // Persist the user's prompt even when the assistant stream dies midway.
        await this.syncConversationUpdate(conversation);
        conversation.needsReload = false;
      }
    } catch {
      conversation.needsReload = true;
      if (conversation.backendId) {
        await this.selectConversation(conversation.id);
      }
    } finally {
      this.showToast('Failed to stream assistant response.', 'error');
    }
  }

  private async ensureRemoteConversation(
    conversation: Conversation,
    title = conversation.title
  ): Promise<void> {
    if (conversation.backendId) {
      return;
    }

    try {
      const response = await firstValueFrom(
        this.chatApi.createConversation({
          name: title || 'New Chat'
        })
      );

      const backendId = this.extractBackendConversationId(response);
      if (!backendId) {
        throw new Error('Conversation id missing from create response.');
      }

      conversation.backendId = backendId;
      conversation.title = response.data.name || conversation.title;
      conversation.createdAt = new Date(response.data.createdAt || conversation.createdAt);
      conversation.needsReload = false;
    } catch {
      this.showToast('Failed to create chat.', 'error');
      throw new Error('Failed to create chat.');
    }
  }

  private extractBackendConversationId(response: CreateConversationResponse): string | undefined {
    return response.data._id;
  }

  private buildChatPayload(conversation: Conversation): ConversationChatEntry[] {
    return conversation.messages.map((message) => ({
      role: message.role,
      content: message.content,
      files: [],
      createdAt: message.time.toISOString(),
      id: String(message.id),
      workflow: this.workflowReference
    }));
  }

  private async syncConversationUpdate(conversation: Conversation): Promise<void> {
    const payload: UpdateConversationRequest = {
      aiConversationId: conversation.backendId,
      name: conversation.title,
      chats: this.buildChatPayload(conversation),
      workflow_name: this.workflowName
    };

    await firstValueFrom(this.chatApi.updateConversation(payload));
  }

  private mapConversationSummary(conversation: ApiConversation): Conversation {
    return {
      id: conversation._id,
      backendId: conversation._id,
      title: conversation.name || 'New conversation',
      createdAt: new Date(conversation.updatedAt || conversation.createdAt),
      messages: [],
      needsReload: false
    };
  }

  private mapApiMessages(messages: ApiConversationDetail['chats']): Message[] {
    return messages.map((message, index) => this.mapApiMessage(message, index));
  }

  private mapApiMessage(message: ApiMessage | Record<string, unknown>, index: number): Message {
    const raw = message as {
      _id?: string;
      id?: string;
      role?: 'user' | 'assistant';
      content?: string;
      createdAt?: string;
    };
    return {
      id: raw.id || raw._id || `${raw.role === 'user' ? 'user' : 'assistant'}:${index}:${raw.createdAt ?? Date.now()}`,
      role: raw.role === 'user' ? 'user' : 'assistant',
      content: raw.content ?? '',
      time: new Date(raw.createdAt ?? Date.now())
    };
  }

  private getConversationGroupLabel(date: Date): string {
    const today = new Date();
    const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const todayOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const diffDays = Math.round((todayOnly.getTime() - dateOnly.getTime()) / 86400000);

    if (diffDays === 0) {
      return 'Today';
    }

    if (diffDays === 1) {
      return 'Yesterday';
    }

    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }).format(date);
  }

  private showToast(text: string, kind: ToastMessage['kind'] = 'success'): void {
    const id = `toast:${Date.now()}-${Math.random().toString(16).slice(2)}`;
    this.toasts.update((list) => [...list, { id, kind, text }]);

    window.setTimeout(() => {
      this.toasts.update((list) => list.filter((toast) => toast.id !== id));
    }, 2400);
  }
}
