import {
  AfterViewChecked,
  Component,
  ElementRef,
  HostListener,
  NgZone,
  OnInit,
  ViewChild,
  inject,
  signal
} from '@angular/core';
import { DatePipe, NgClass, NgFor, NgIf } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { AppStateService } from '../../shared/app-state.service';
import { Router } from '@angular/router';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  LucideAngularModule,
  Menu,
  MessageSquare,
  Paperclip,
  SendHorizontal,
  Square,
  Trash2
} from 'lucide-angular';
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
import { MarkdownRendererComponent } from '../../shared/markdown-renderer.component';

// Single chat message inside a conversation thread.
interface Message {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  time: Date;
}

// A conversation shown in the sidebar and opened in the main panel.
interface Conversation {
  id: number;
  backendId?: string;
  title: string;
  createdAt: Date;
  messages: Message[];
}

interface ConversationGroup {
  label: string;
  conversations: Conversation[];
}

interface ToastMessage {
  id: number;
  kind: 'success' | 'error';
  text: string;
}

@Component({
  standalone: true,
  selector: 'app-chat',
  imports: [NgFor, NgIf, NgClass, DatePipe, LucideAngularModule, MarkdownRendererComponent],
  templateUrl: './chat.component.html'
})
export class ChatComponent implements AfterViewChecked, OnInit {
  @ViewChild('scrollContainer') private scrollContainer?: ElementRef<HTMLDivElement>;
  @ViewChild('composer') private composer?: ElementRef<HTMLTextAreaElement>;
  private readonly appState = inject(AppStateService);
  private readonly chatApi = inject(ChatApiService);
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);

  // UI state signals.
  sidebarOpen = signal(false);
  sidebarCollapsed = signal(false);
  sidebarLoading = signal(true);
  sidebarWidth = signal(224);
  isResizingSidebar = signal(false);
  profileOpen = signal(false);
  streaming = signal(false);
  streamingConversationId = signal<number | null>(null);
  conversationLoading = signal(false);
  showScrollToBottom = signal(false);

  // Chat data state.
  conversations = signal<Conversation[]>([]);
  activeConversationId = signal<number | null>(null);

  // Sidebar and input state.
  searchQuery = signal('');
  draftMessage = signal('');
  pendingDeleteConversationId = signal<number | null>(null);
  toasts = signal<ToastMessage[]>([]);
  copiedMessageId = signal<number | null>(null);

  // Empty-state quick prompts.
  readonly suggestions = [
    'What is the YoY change in Long-Term Borrowings from December 2024 to December 2025?',
    'What is the total Revenue from Operations for the Renewable Energy business line in Rajasthan for December 2025?',
    'Compare Finance Cost vs Finance Income across all business lines for December 2025.',
    'What is the YoY change in Finance Cost for the Transmission business line?'
  ];

  typingText = '';
  private currentStream?: StreamHandle;
  private shouldAutoScroll = false;
  private pendingScrollBehavior: ScrollBehavior = 'auto';
  private stickToBottom = true;
  private resizeStartX = 0;
  private resizeStartWidth = 224;
  private removeResizeMoveListener?: () => void;
  private removeResizeUpListener?: () => void;
  private readonly workflowName = 'chat_agent';
  private readonly workflowReference: WorkflowReference = {
    workflowId: '6940cd95469a2e06fe65b185',
    name: 'Chat Assistant',
    value: 'chat_agent'
  };
  readonly brandIconUrl = 'https://dg4e57nn4fnta.cloudfront.net/logos/ReNew.svg';
  readonly menuIcon = Menu;
  readonly messageSquareIcon = MessageSquare;
  readonly trash2Icon = Trash2;
  readonly paperclipIcon = Paperclip;
  readonly sendHorizontalIcon = SendHorizontal;
  readonly squareIcon = Square;
  readonly chevronLeftIcon = ChevronLeft;
  readonly chevronRightIcon = ChevronRight;
  readonly copyIcon = Copy;

  ngOnInit(): void {
    void this.loadConversationHistory();
  }

  // Active signed-in user data is shared with the dashboard.
  get currentUser() {
    return this.appState.currentUser();
  }

  get messageUsageLabel(): string {
    const user = this.currentUser;
    if (!user) {
      return 'No account';
    }

    return `${user.usedThisMonth}/${user.monthlyLimit} Messages`;
  }

  get userInitial(): string {
    const user = this.currentUser;
    if (!user) {
      return '?';
    }

    return user.name.trim().charAt(0).toUpperCase() || 'U';
  }

  get chatRestrictionMessage(): string {
    const user = this.currentUser;
    if (!user) {
      return 'Sign in to continue chatting.';
    }

    if (!user.isApproved) {
      return 'Your account is pending approval. Chat is disabled until access is approved.';
    }

  /* Commented out monthly limit check for now, but can be re-enabled once we have relavent data and API's avaliable.
    if (user.usedThisMonth >= user.monthlyLimit) {
      return 'You have reached your monthly message limit. Increase the limit in the dashboard to continue.';
    }
  */

    return '';
  }

  get canSend(): boolean {
    return !this.chatRestrictionMessage && !this.streaming() && !this.conversationLoading();
  }

  get isStreamingActiveConversation(): boolean {
    return this.streaming() && this.streamingConversationId() === this.activeConversationId();
  }

  // Currently selected conversation (or null when starting fresh).
  get activeConversation(): Conversation | null {
    const id = this.activeConversationId();
    if (!id) {
      return null;
    }
    return this.conversations().find((conv) => conv.id === id) ?? null;
  }

  // Sidebar search filter for chat history.
  get filteredConversations(): Conversation[] {
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) {
      return this.conversations();
    }

    return this.conversations().filter((conv) =>
      conv.title.toLowerCase().includes(query)
    );
  }

  get groupedConversations(): ConversationGroup[] {
    const groups = new Map<string, Conversation[]>();

    for (const conversation of this.filteredConversations) {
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

  trackConversationGroup(_index: number, group: ConversationGroup): string {
    return group.label;
  }

  trackConversation(_index: number, conversation: Conversation): number {
    return conversation.id;
  }

  // Used to switch between empty-state and message thread UI.
  get isEmptyChat(): boolean {
    const conversation = this.activeConversation;
    return conversation === null || conversation.messages.length === 0;
  }

  // Closes profile menu when clicking outside the avatar/dropdown.
  @HostListener('document:click', ['$event'])
  handleClick(event: Event): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.profile')) {
      this.profileOpen.set(false);
    }
  }

  toggleSidebar(): void {
    this.sidebarOpen.update((value) => !value);
  }

  toggleSidebarCollapse(): void {
    this.sidebarCollapsed.update((value) => !value);
  }

  toggleProfile(): void {
    this.profileOpen.update((value) => !value);
  }

  startSidebarResize(event: MouseEvent): void {
    if (this.sidebarCollapsed() || window.innerWidth < 768) {
      return;
    }

    event.preventDefault();
    this.resizeStartX = event.clientX;
    this.resizeStartWidth = this.sidebarWidth();
    this.isResizingSidebar.set(true);
    this.bindResizeListeners();
  }

  signOut(): void {
    this.profileOpen.set(false);
    this.appState.clearCurrentUser();
    this.router.navigate(['/']);
  }

  goHome(): void {
    this.sidebarOpen.set(false);
    this.router.navigate(['/']);
  }

  updateSearch(value: string): void {
    this.searchQuery.set(value);
  }

  formatMessageTime(time: Date): string {
    const messageDate = new Date(time);
    const now = new Date();
    const messageDay = new Date(messageDate.getFullYear(), messageDate.getMonth(), messageDate.getDate());
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.round((today.getTime() - messageDay.getTime()) / 86400000);
    const clock = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit'
    }).format(messageDate);

    if (diffDays === 0) {
      return `today at ${clock}`;
    }

    if (diffDays === 1) {
      return `yesterday at ${clock}`;
    }

    const dayLabel = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric'
    }).format(messageDate);

    return `${dayLabel} at ${clock}`;
  }

  async copyMessage(message: Message): Promise<void> {
    try {
      await navigator.clipboard.writeText(message.content);
      this.copiedMessageId.set(message.id);
      window.setTimeout(() => {
        if (this.copiedMessageId() === message.id) {
          this.copiedMessageId.set(null);
        }
      }, 1800);
    } catch {
      this.showToast('Failed to copy message.', 'error');
    }
  }

  // Auto-grow textarea up to a max height while typing.
  onTextareaInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    target.style.height = '40px';
    target.style.height = `${Math.min(target.scrollHeight, 160)}px`;
  }

  // Enter sends message. Shift+Enter inserts a new line.
  onInputKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.send();
    }
  }

  // Opens a fresh empty state. A sidebar conversation is created only after the first send.
  async newChat(): Promise<void> {
    this.conversations.update((list) =>
      list.filter((conversation) => conversation.backendId || conversation.messages.length > 0)
    );
    this.activeConversationId.set(null);
    this.sidebarOpen.set(false);
    this.draftMessage.set('');
    this.stickToBottom = true;
    this.showScrollToBottom.set(false);
    this.resetComposerHeight();
  }

  // Selects a conversation from sidebar and closes mobile sidebar.
  async selectConversation(id: number): Promise<void> {
    this.activeConversationId.set(id);
    this.sidebarOpen.set(false);
    this.stickToBottom = true;
    this.showScrollToBottom.set(false);

    const conversation = this.conversations().find((conv) => conv.id === id);
    if (!conversation?.backendId || this.streamingConversationId() === id) {
      this.requestBottomScroll('auto');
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
                messages: this.mapApiMessages(detail.chats)
              }
            : item
        )
      );
      this.stickToBottom = true;
      this.showScrollToBottom.set(false);
      this.requestBottomScroll('auto');
    } catch {
      this.showToast('Failed to load chat.', 'error');
    } finally {
      this.conversationLoading.set(false);
    }
  }

  onScroll(): void {
    if (!this.scrollContainer?.nativeElement) {
      return;
    }

    const isNearBottom = this.isNearBottom(this.scrollContainer.nativeElement);
    this.stickToBottom = isNearBottom;
    this.showScrollToBottom.set(!isNearBottom);
  }

  scrollToLatest(): void {
    this.stickToBottom = true;
    this.showScrollToBottom.set(false);
    this.scrollToBottom('smooth');
  }

  // Removes a conversation and safely switches active selection.
  async deleteConversation(id: number): Promise<void> {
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
      this.activeConversationId.set(updated.length ? updated[0].id : null);
    }

    this.showToast('Chat deleted.');
  }

  openDeleteModal(id: number): void {
    this.pendingDeleteConversationId.set(id);
  }

  cancelDelete(): void {
    this.pendingDeleteConversationId.set(null);
  }

  async confirmDelete(): Promise<void> {
    const id = this.pendingDeleteConversationId();
    if (!id) {
      return;
    }
    this.pendingDeleteConversationId.set(null);
    await this.deleteConversation(id);
  }

  // Click on suggestion card should behave exactly like send.
  sendSuggestion(suggestion: string): void {
    this.draftMessage.set(suggestion);
    this.send();
  }

  // Main send action:
  // 1) ensure a conversation exists
  // 2) append user message
  // 3) simulate streaming assistant response
  async send(): Promise<void> {
    const text = this.draftMessage().trim();
    if (!text || !this.canSend) {
      return;
    }

    let conversation = this.activeConversation;
    if (!conversation) {
      conversation = this.createConversation('New conversation');
      this.selectConversation(conversation.id);
    }

    try {
      await this.ensureRemoteConversation(conversation, this.truncateTitle(text));
    } catch {
      return;
    }

    conversation.messages.push({
      id: Date.now(),
      role: 'user',
      content: text,
      time: new Date()
    });
    this.stickToBottom = true;
    this.showScrollToBottom.set(false);
    this.requestBottomScroll('auto');

    if (!conversation.title || conversation.title === 'New conversation') {
      conversation.title = this.truncateTitle(text);
    }

    this.appState.incrementCurrentUserUsage();
    this.draftMessage.set('');
    this.resetComposerHeight();
    this.simulateStreaming(conversation);
  }

  // Stop current simulated streaming response.
  abort(): void {
    this.currentStream?.abort();
    this.currentStream = undefined;
    this.streaming.set(false);
    this.streamingConversationId.set(null);
    this.typingText = '';
  }

  // Keep the latest content visible as messages stream in.
  ngAfterViewChecked(): void {
    if (!this.shouldAutoScroll || this.conversationLoading()) {
      return;
    }

    if (this.streamingConversationId() !== null && this.streamingConversationId() !== this.activeConversationId()) {
      this.shouldAutoScroll = false;
      return;
    }

    const behavior = this.pendingScrollBehavior;
    this.shouldAutoScroll = false;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        this.scrollToBottom(behavior);
      });
    });
  }

  // Helper to create a new conversation object and prepend to history.
  private createConversation(title: string): Conversation {
    const id = Date.now();
    const conversation: Conversation = {
      id,
      title,
      createdAt: new Date(),
      messages: []
    };

    this.conversations.update((convList) => [conversation, ...convList]);
    return conversation;
  }

  // Sidebar titles should stay short and scan-friendly.
  private truncateTitle(text: string): string {
    const trimmed = text.trim();
    if (trimmed.length <= 36) {
      return trimmed;
    }
    return `${trimmed.slice(0, 36)}...`;
  }

  // Simulated token-by-token response to mimic streaming behavior.
  private simulateStreaming(conversation: Conversation): void {
    this.streaming.set(true);
    this.streamingConversationId.set(conversation.id);
    this.typingText = '';
    this.stickToBottom = true;
    this.showScrollToBottom.set(false);
    this.requestBottomScroll('auto');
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
          this.typingText += chunk;
          if (this.stickToBottom) {
            this.requestBottomScroll('auto');
          }
        },
        onDone: (fullText) => {
          void this.finishStream(conversation.id, prompt, fullText);
        },
        onError: () => {
          this.streaming.set(false);
          this.streamingConversationId.set(null);
          this.typingText = '';
          this.currentStream = undefined;
          this.showToast('Failed to stream assistant response.', 'error');
        }
      }
    );
    void this.currentStream.completed.catch(() => undefined);
  }

  private async finishStream(chatId: number, prompt: string, response: string): Promise<void> {
    this.currentStream = undefined;
    this.streaming.set(false);
    this.streamingConversationId.set(null);

    const conversation = this.conversations().find((conv) => conv.id === chatId);
    if (!conversation) {
      this.typingText = '';
      return;
    }

    if (conversation.title === 'New conversation' && conversation.messages.length === 1) {
      conversation.title = this.truncateTitle(prompt);
    }

    conversation.messages.push({
      id: Date.now() + 1,
      role: 'assistant',
      content: response,
      time: new Date()
    });
    if (this.stickToBottom) {
      this.requestBottomScroll('auto');
    }

    this.typingText = '';

    try {
      await this.syncConversationUpdate(conversation);
    } catch {
      this.showToast('Failed to save chat changes.', 'error');
    }
  }

  // Scroll message pane to the latest message/typing state.
  private scrollToBottom(behavior: ScrollBehavior = 'auto'): void {
    if (!this.scrollContainer?.nativeElement) {
      return;
    }

    const el = this.scrollContainer.nativeElement;
    el.scrollTo({
      top: el.scrollHeight,
      behavior
    });
  }

  private requestBottomScroll(behavior: ScrollBehavior = 'auto'): void {
    this.pendingScrollBehavior = behavior;
    this.shouldAutoScroll = true;
  }

  private isNearBottom(element: HTMLDivElement): boolean {
    const threshold = 96;
    return element.scrollHeight - element.scrollTop - element.clientHeight <= threshold;
  }

  // After send, collapse composer back to single-line height.
  private resetComposerHeight(): void {
    if (!this.composer?.nativeElement) {
      return;
    }

    this.composer.nativeElement.style.height = '40px';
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
    const id = Date.now() + Math.floor(Math.random() * 1000);
    this.toasts.update((list) => [...list, { id, kind, text }]);

    window.setTimeout(() => {
      this.toasts.update((list) => list.filter((toast) => toast.id !== id));
    }, 2400);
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

  private async loadConversationHistory(): Promise<void> {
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

  private mapConversationSummary(conversation: ApiConversation): Conversation {
    return {
      id: Date.now() + Math.floor(Math.random() * 10000),
      backendId: conversation._id,
      title: conversation.name || 'New conversation',
      createdAt: new Date(conversation.updatedAt || conversation.createdAt),
      messages: []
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
    const parsedId = Number(raw.id);

    return {
      id: Number.isFinite(parsedId) ? parsedId : Date.now() + index,
      role: raw.role === 'user' ? 'user' : 'assistant',
      content: raw.content ?? '',
      time: new Date(raw.createdAt ?? Date.now())
    };
  }

  private bindResizeListeners(): void {
    this.cleanupResizeListeners();

    this.zone.runOutsideAngular(() => {
      const handleMove = (event: MouseEvent) => {
        const nextWidth = this.resizeStartWidth + (event.clientX - this.resizeStartX);
        const clampedWidth = Math.max(180, Math.min(400, nextWidth));

        this.zone.run(() => {
          this.sidebarWidth.set(clampedWidth);
        });
      };

      const handleUp = () => {
        this.zone.run(() => {
          this.isResizingSidebar.set(false);
        });
        this.cleanupResizeListeners();
      };

      document.addEventListener('mousemove', handleMove);
      document.addEventListener('mouseup', handleUp, { once: true });

      this.removeResizeMoveListener = () => document.removeEventListener('mousemove', handleMove);
      this.removeResizeUpListener = () => document.removeEventListener('mouseup', handleUp);
    });
  }

  private cleanupResizeListeners(): void {
    this.removeResizeMoveListener?.();
    this.removeResizeUpListener?.();
    this.removeResizeMoveListener = undefined;
    this.removeResizeUpListener = undefined;
  }
}
