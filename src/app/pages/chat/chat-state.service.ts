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
  StreamEventPayload,
  StreamHandle,
  UpdateConversationRequest,
  WorkflowReference
} from '../../shared/api/types';
import { Conversation, ConversationGroup, Message, ToastMessage } from './chat.models';

interface SendHooks {
  onUserMessageAdded?: () => void;
  onChunk?: () => void;
  onStreamStateChanged?: () => void;
  onAssistantMessageAdded?: () => void;
  onUsageAccepted?: () => void;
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
  readonly streamingMessages = signal<Message[]>([]);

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
    } catch (error) {
      this.conversations.set([]);
      this.showToast(this.getErrorToastMessage(error), 'error');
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
    } catch (error) {
      this.showToast(this.getErrorToastMessage(error), 'error');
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
      } catch (error) {
        this.showToast(this.getErrorToastMessage(error), 'error');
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

    const userMessage: Message = {
      id: this.createLocalId('message'),
      role: 'user',
      content: trimmed,
      time: new Date()
    };

    const nextTitle =
      !conversation.title || conversation.title === 'New conversation'
        ? this.truncateTitle(trimmed)
        : conversation.title;

    this.replaceConversation(conversation.id, {
      ...conversation,
      title: nextTitle,
      messages: [...conversation.messages, userMessage]
    });

    hooks.onUserMessageAdded?.();
    this.streamConversation(
      this.conversations().find((conv) => conv.id === conversation!.id) ?? conversation,
      hooks
    );
  }

  abortStream(): void {
    this.currentStream?.abort();
    this.currentStream = undefined;
    this.streaming.set(false);
    this.streamingConversationId.set(null);
    this.typingText.set('');
    this.streamingMessages.set([]);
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
    this.streamingMessages.set([]);

    const prompt = conversation.messages[conversation.messages.length - 1]?.content ?? '';
    this.currentStream = this.chatApi.streamAssistantResponse(
      {
        conversationId: conversation.backendId,
        chat: this.buildStreamingChatPayload(conversation),
        workflow_name: this.workflowName,
        messages: conversation.messages
          .filter((message) => message.role === 'user' || message.role === 'assistant')
          .map((message) => ({
          role: message.role,
          content: message.content
        }))
      },
      {
        onChunk: (chunk) => {
          this.appendStreamingAssistantChunk(chunk);
          hooks.onChunk?.();
        },
        onEvent: (event) => {
          this.handleStreamEvent(event);
          hooks.onStreamStateChanged?.();
        },
        onDone: (fullText) => {
          void this.finishStream(conversation!.id, prompt, fullText, hooks);
        },
        onError: (error) => {
          this.streaming.set(false);
          this.streamingConversationId.set(null);
          this.typingText.set('');
          this.currentStream = undefined;
          // A failed stream should not automatically drop the user prompt. We
          // try to persist the partial state so reopening the chat is still consistent.
          void this.handleStreamFailure(conversation!.id, error);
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
      this.streamingMessages.set([]);
      return;
    }

    const nextTitle =
      conversation.title === 'New conversation' && conversation.messages.length === 1
        ? this.truncateTitle(prompt)
        : conversation.title;
    const finalizedMessages = this.finalizeStreamingMessages(response);
    const nextConversation: Conversation = {
      ...conversation,
      title: nextTitle,
      messages: [...conversation.messages, ...finalizedMessages]
    };

    this.replaceConversation(chatId, nextConversation);
    this.typingText.set('');
    this.streamingMessages.set([]);
    hooks.onAssistantMessageAdded?.();

    try {
      await this.ensureRemoteConversation(nextConversation, nextConversation.title);
      const persistedConversation =
        this.conversations().find((conv) => conv.id === chatId) ?? nextConversation;
      await this.syncConversationUpdate(persistedConversation);
      // Usage should only move after the backend accepts the updated conversation.
      this.appState.incrementCurrentUserUsage();
      hooks.onUsageAccepted?.();
      const syncedConversation = this.conversations().find((conv) => conv.id === chatId) ?? nextConversation;
      this.replaceConversation(chatId, {
        ...syncedConversation,
        needsReload: false
      });
    } catch {
      const failedConversation = this.conversations().find((conv) => conv.id === chatId) ?? nextConversation;
      this.replaceConversation(chatId, {
        ...failedConversation,
        needsReload: true
      });
      this.showToast(this.getErrorToastMessage(), 'error');
      if (failedConversation.backendId) {
        await this.selectConversation(failedConversation.id);
      }
    }
  }

  private async handleStreamFailure(chatId: string, error?: Error): Promise<void> {
    const conversation = this.conversations().find((conv) => conv.id === chatId);
    if (!conversation) {
      this.showToast(this.getStreamFailureMessage(error), 'error');
      return;
    }

    try {
      if (conversation.backendId) {
        // Persist the user's prompt even when the assistant stream dies midway.
        await this.syncConversationUpdate(conversation);
        this.replaceConversation(conversation.id, {
          ...conversation,
          needsReload: false
        });
      }
    } catch {
      this.replaceConversation(conversation.id, {
        ...conversation,
        needsReload: true
      });
      if (conversation.backendId) {
        await this.selectConversation(conversation.id);
      }
    } finally {
      this.streamingMessages.set([]);
      this.typingText.set('');
      this.showToast(this.getStreamFailureMessage(error), 'error');
    }
  }

  private getStreamFailureMessage(error?: Error): string {
    return this.getErrorToastMessage(error);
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

      this.replaceConversation(conversation.id, {
        ...conversation,
        backendId,
        title: response.data.name || conversation.title,
        createdAt: new Date(response.data.createdAt || conversation.createdAt),
        needsReload: false
      });
    } catch (error) {
      this.showToast(this.getErrorToastMessage(error), 'error');
      throw new Error('Failed to create chat.');
    }
  }

  private extractBackendConversationId(response: CreateConversationResponse): string | undefined {
    return response.data._id;
  }

  private buildChatPayload(conversation: Conversation): ConversationChatEntry[] {
    const entries: ConversationChatEntry[] = [];
    const messages = conversation.messages;

    for (let index = 0; index < messages.length; index += 1) {
      const message = messages[index];

      if (message.role === 'user') {
        entries.push({
          role: 'user',
          content: message.content,
          files: [],
          createdAt: message.time.toISOString(),
          id: String(message.id),
          workflow: this.workflowReference
        });
        continue;
      }

      if (message.role === 'chart') {
        entries.push({
          role: 'chart',
          content: message.content,
          files: [],
          createdAt: message.time.toISOString(),
          id: String(message.id),
          workflow: this.workflowReference,
          vega_lite: message.vegaLite
        });
        continue;
      }

      if (message.role === 'table') {
        entries.push({
          role: 'table',
          content: message.tableData ?? message.content,
          files: [],
          createdAt: message.time.toISOString(),
          id: String(message.id),
          workflow: this.workflowReference,
          table_data: message.tableData ?? message.content
        });
        continue;
      }

      if (message.role !== 'assistant') {
        continue;
      }

      const relatedSteps: string[] = [];
      const relatedTools: NonNullable<ConversationChatEntry['tools']> = [];

      for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
        const previous = messages[cursor];
        if (previous.role === 'user' || previous.role === 'assistant') {
          break;
        }

        if (previous.role === 'step_update') {
          relatedSteps.unshift(this.serializeStepUpdate(previous));
        }

        if (previous.role === 'tool') {
          relatedTools.unshift({
            name: previous.name,
            content: previous.content,
            run_id: previous.runId
          });
        }
      }

      entries.push({
        role: 'assistant',
        content: message.content,
        files: [],
        createdAt: message.time.toISOString(),
        id: String(message.id),
        workflow: this.workflowReference,
        ...(relatedSteps.length ? { reasoning: relatedSteps.join('\n\n') } : {}),
        ...(relatedTools.length ? { tools: relatedTools } : {})
      });
    }

    return entries;
  }

  private buildStreamingChatPayload(conversation: Conversation): ConversationChatEntry[] {
    return conversation.messages
      .filter(
        (message): message is Message & { role: 'user' | 'assistant' } =>
          message.role === 'user' || message.role === 'assistant'
      )
      .map((message) => ({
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
    return messages.flatMap((message, index) => this.expandApiMessage(message, index));
  }

  private expandApiMessage(message: ApiMessage | Record<string, unknown>, index: number): Message[] {
    const raw = message as {
      _id?: string;
      id?: string;
      role?: 'user' | 'assistant' | 'step_update' | 'tool' | 'chart' | 'table';
      content?: unknown;
      createdAt?: string;
      name?: string;
      runId?: string;
      run_id?: string;
      description?: string;
      goal?: string;
      status?: 'started' | 'completed' | 'failed';
      reasoning?: string;
      tools?: Array<{
        name?: string;
        content?: unknown;
        run_id?: string;
      }>;
      vega_lite?: Record<string, unknown> | Record<string, unknown>[];
      table_data?: unknown;
    };
    const baseId = raw.id || raw._id || `${raw.role ?? 'assistant'}:${index}:${raw.createdAt ?? Date.now()}`;
    const baseMessage: Message = {
      id: baseId,
      role: this.normalizeRole(raw.role),
      content: this.normalizeMessageContent(raw.content),
      time: new Date(raw.createdAt ?? Date.now()),
      name: raw.name,
      runId: raw.runId ?? raw.run_id,
      description: raw.description,
      goal: raw.goal,
      status: raw.status
    };

    if (baseMessage.role === 'chart') {
      return [{
        ...baseMessage,
        vegaLite: this.normalizeVegaLite(raw.vega_lite)
      }];
    }

    if (baseMessage.role === 'table') {
      return [{
        ...baseMessage,
        tableData: raw.table_data ?? raw.content
      }];
    }

    if (baseMessage.role !== 'assistant') {
      return [baseMessage];
    }

    const messagesToShow: Message[] = [];
    const reasoning = typeof raw.reasoning === 'string' ? raw.reasoning.trim() : '';
    if (reasoning) {
      messagesToShow.push({
        id: `${baseId}:reasoning`,
        role: 'step_update',
        content: reasoning,
        time: baseMessage.time,
        description: 'Thought'
      });
    }

    for (const [toolIndex, tool] of (raw.tools ?? []).entries()) {
      messagesToShow.push({
        id: `${baseId}:tool:${toolIndex}`,
        role: 'tool',
        content: this.normalizeMessageContent(tool.content),
        time: baseMessage.time,
        name: tool.name,
        runId: tool.run_id
      });
    }

    messagesToShow.push(baseMessage);
    return messagesToShow;
  }

  private serializeStepUpdate(step: Message): string {
    const description = step.description?.trim();
    const goal = step.goal?.trim() || step.content?.trim();

    if (description && goal) {
      return `${description}\n${goal}`;
    }

    return description || goal || '';
  }

  private normalizeVegaLite(
    raw?: Record<string, unknown> | Record<string, unknown>[]
  ): Record<string, unknown>[] | undefined {
    if (!raw) {
      return undefined;
    }
    const specs = Array.isArray(raw) ? raw : [raw];
    const result: Record<string, unknown>[] = [];
    for (const spec of specs) {
      const concatChildren = spec['vconcat'] ?? spec['hconcat'] ?? spec['concat'];
      if (Array.isArray(concatChildren) && concatChildren.length > 0) {
        const shared: Record<string, unknown> = {};
        if (spec['$schema']) {
          shared['$schema'] = spec['$schema'];
        }
        for (const child of concatChildren) {
          if (child && typeof child === 'object') {
            const childSpec = { ...shared, ...(child as Record<string, unknown>) };
            delete childSpec['width'];
            result.push(childSpec);
          }
        }
      } else {
        result.push(spec);
      }
    }
    return result.length > 0 ? result : undefined;
  }

  private normalizeRole(role?: 'user' | 'assistant' | 'step_update' | 'tool' | 'chart' | 'table'): Message['role'] {
    switch (role) {
      case 'user':
      case 'step_update':
      case 'tool':
      case 'chart':
      case 'table':
        return role;
      default:
        return 'assistant';
    }
  }

  private appendStreamingAssistantChunk(chunk: string): void {
    if (!chunk) {
      return;
    }

    const timestamp = new Date();
    this.typingText.update((value) => value + chunk);
    this.streamingMessages.update((messages) => {
      const next = [...messages];
      const last = next[next.length - 1];

      if (last?.role === 'assistant') {
        next[next.length - 1] = {
          ...last,
          content: last.content + chunk,
          time: timestamp
        };
        return next;
      }

      next.push({
        id: this.createLocalId('message'),
        role: 'assistant',
        content: chunk,
        time: timestamp
      });
      return next;
    });
  }

  private handleStreamEvent(event: StreamEventPayload): void {
    switch (event.role) {
      case 'tool':
        this.pushStreamingTool(event);
        break;
      case 'chart':
        this.pushStreamingChart(event);
        break;
      case 'table':
        this.pushStreamingTable(event);
        break;
      case 'step_update':
        this.upsertStreamingStepUpdate(event);
        break;
      default:
        break;
    }
  }

  private pushStreamingTool(event: StreamEventPayload): void {
    this.streamingMessages.update((messages) => [
      ...messages,
      {
        id: this.createLocalId('message'),
        role: 'tool',
        content: this.normalizeMessageContent(event.content),
        time: new Date(),
        name: event.name,
        runId: event.run_id ?? event.runId
      }
    ]);
  }

  private pushStreamingChart(event: StreamEventPayload): void {
    this.streamingMessages.update((messages) => [
      ...messages,
      {
        id: this.createLocalId('message'),
        role: 'chart',
        content: this.normalizeMessageContent(event.content),
        time: new Date(),
        vegaLite: this.normalizeVegaLite(event.vega_lite)
      }
    ]);
  }

  private pushStreamingTable(event: StreamEventPayload): void {
    this.streamingMessages.update((messages) => [
      ...messages,
      {
        id: this.createLocalId('message'),
        role: 'table',
        content: this.normalizeMessageContent(event.content),
        time: new Date(),
        tableData: event.table_data ?? event.content
      }
    ]);
  }

  private upsertStreamingStepUpdate(event: StreamEventPayload): void {
    const stepKey = event.step_id ?? event.stepId ?? this.createLocalId('message');

    this.streamingMessages.update((messages) => {
      const next = [...messages];
      const existingIndex = next.findIndex(
        (message) => message.role === 'step_update' && message.runId === stepKey
      );

      const nextMessage: Message = {
        id: existingIndex >= 0 ? next[existingIndex].id : this.createLocalId('message'),
        role: 'step_update',
        content: this.normalizeMessageContent(event.content),
        time: new Date(),
        runId: stepKey,
        description: event.description,
        goal: event.goal,
        status: event.status
      };

      if (existingIndex >= 0) {
        next[existingIndex] = {
          ...next[existingIndex],
          ...nextMessage,
          description: event.description ?? next[existingIndex].description,
          goal: event.goal ?? next[existingIndex].goal,
          content: nextMessage.content || next[existingIndex].content
        };
        return next;
      }

      next.push(nextMessage);
      return next;
    });
  }

  private finalizeStreamingMessages(fullText: string): Message[] {
    const current = this.streamingMessages();
    if (current.length) {
      return current.map((message) =>
        message.role === 'assistant' && !message.content && fullText
          ? { ...message, content: fullText }
          : message
      );
    }

    if (!fullText) {
      return [];
    }

    return [
      {
        id: this.createLocalId('message'),
        role: 'assistant',
        content: fullText,
        time: new Date()
      }
    ];
  }

  private normalizeMessageContent(content: unknown): string {
    if (typeof content === 'string') {
      return content;
    }

    if (content == null) {
      return '';
    }

    try {
      return JSON.stringify(content, null, 2);
    } catch {
      return String(content);
    }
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

  private replaceConversation(id: string, nextConversation: Conversation): void {
    this.conversations.update((list) =>
      list.map((conversation) => (conversation.id === id ? nextConversation : conversation))
    );
  }

  private getErrorToastMessage(error?: unknown): string {
    if (this.isPlainObject(error)) {
      const directMessage = error['message'];
      if (typeof directMessage === 'string' && directMessage.trim()) {
        return this.extractMeaningfulErrorMessage(directMessage);
      }

      const nestedError = error['error'];
      if (this.isPlainObject(nestedError)) {
        const nestedMessage = nestedError['message'];
        if (typeof nestedMessage === 'string' && nestedMessage.trim()) {
          return this.extractMeaningfulErrorMessage(nestedMessage);
        }
      }
    }

    return 'Some error occurred.';
  }

  private extractMeaningfulErrorMessage(message: string): string {
    const trimmed = message.trim();
    if (!trimmed) {
      return 'Some error occurred.';
    }

    const parsedMessage = this.extractMessageFromJsonBlob(trimmed);
    if (parsedMessage) {
      return parsedMessage;
    }

    if (!trimmed.includes('\n') && trimmed.length <= 180 && !trimmed.includes('{"statusCode"')) {
      return trimmed;
    }

    return 'Some error occurred.';
  }

  private extractMessageFromJsonBlob(input: string): string | null {
    const firstBrace = input.indexOf('{');
    const lastBrace = input.lastIndexOf('}');
    if (firstBrace === -1 || lastBrace <= firstBrace) {
      return null;
    }

    try {
      const parsed = JSON.parse(input.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
      const directMessage = parsed['message'];
      if (typeof directMessage === 'string' && directMessage.trim()) {
        return directMessage.trim();
      }

      const nestedError = parsed['error'];
      if (this.isPlainObject(nestedError)) {
        const nestedMessage = nestedError['message'];
        if (typeof nestedMessage === 'string' && nestedMessage.trim()) {
          return nestedMessage.trim();
        }
      }
    } catch {
      return null;
    }

    return null;
  }

  private isPlainObject(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }
}
