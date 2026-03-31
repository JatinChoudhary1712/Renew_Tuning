import {
  AfterViewChecked,
  Component,
  HostListener,
  NgZone,
  OnInit,
  ViewChild,
  inject,
  signal
} from '@angular/core';
import { NgIf } from '@angular/common';
import { AppStateService } from '../../shared/app-state.service';
import { Router } from '@angular/router';
import { LucideAngularModule, Menu } from 'lucide-angular';
import { ChatSidebarComponent } from './chat-sidebar.component';
import { ChatEmptyStateComponent } from './chat-empty-state.component';
import { ChatThreadComponent } from './chat-thread.component';
import { ChatInputBarComponent } from './chat-input-bar.component';
import { ChatDeleteModalComponent } from './chat-delete-modal.component';
import { ChatToasterComponent } from './chat-toaster.component';
import { ChatToolsModalComponent } from './chat-tools-modal.component';
import { ChatStateService } from './chat-state.service';
import { Conversation, ConversationGroup, Message, SidebarConversationGroup } from './chat.models';

@Component({
  standalone: true,
  selector: 'app-chat',
  host: {
    class: 'block h-dvh overflow-hidden overscroll-none'
  },
  providers: [ChatStateService],
  imports: [
    NgIf,
    LucideAngularModule,
    ChatSidebarComponent,
    ChatEmptyStateComponent,
    ChatThreadComponent,
    ChatInputBarComponent,
    ChatDeleteModalComponent,
    ChatToasterComponent,
    ChatToolsModalComponent
  ],
  templateUrl: './chat.component.html'
})
export class ChatComponent implements AfterViewChecked, OnInit {
  @ViewChild(ChatThreadComponent) private chatThread?: ChatThreadComponent;
  @ViewChild(ChatInputBarComponent) private chatInputBar?: ChatInputBarComponent;
  private readonly appState = inject(AppStateService);
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  private readonly chatState = inject(ChatStateService);

  // UI state signals.
  sidebarOpen = signal(false);
  sidebarCollapsed = signal(false);
  sidebarLoading = this.chatState.sidebarLoading;
  sidebarWidth = signal(272);
  isResizingSidebar = signal(false);
  profileOpen = signal(false);
  streaming = this.chatState.streaming;
  streamingConversationId = this.chatState.streamingConversationId;
  conversationLoading = this.chatState.conversationLoading;
  showScrollToBottom = signal(false);
  openConversationMenuId = signal<string | null>(null);
  openConversationMenuDirection = signal<'up' | 'down'>('down');

  // Chat data state.
  conversations = this.chatState.conversations;
  activeConversationId = this.chatState.activeConversationId;

  // Sidebar and input state.
  searchQuery = signal('');
  draftMessage = signal('');
  pendingDeleteConversationId = signal<string | null>(null);
  toasts = this.chatState.toasts;
  copiedMessageId = signal<string | null>(null);
  selectedTools = signal<Message[]>([]);

  // Empty-state quick prompts.
  readonly suggestions = [
    'What is the YoY change in Long-Term Borrowings from December 2024 to December 2025?',
    'What is the total Revenue from Operations for the Renewable Energy business line in Rajasthan for December 2025?',
    'Compare Finance Cost vs Finance Income across all business lines for December 2025.',
    'What is the Cash and Cash Equivalents position for Maharashtra entities?'
  ];

  get typingText(): string {
    return this.chatState.typingText();
  }

  get streamingMessages(): Message[] {
    return this.chatState.streamingMessages();
  }

  // Scroll-follow stays local to the container because it is tied to DOM state,
  // not backend state. Keeping it here avoids leaking view concerns into the service.
  private shouldAutoScroll = false;
  private pendingScrollBehavior: ScrollBehavior = 'auto';
  private stickToBottom = true;
  private resizeStartX = 0;
  private resizeStartWidth = 272;
  private removeResizeMoveListener?: () => void;
  private removeResizeUpListener?: () => void;
  readonly brandIconUrl = 'https://dg4e57nn4fnta.cloudfront.net/logos/ReNew.svg';
  readonly menuIcon = Menu;

  ngOnInit(): void {
    void this.chatState.loadConversationHistory();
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

  get isAdmin(): boolean {
    return this.currentUser?.role === 'admin';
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
    return this.chatState.activeConversation();
  }

  // Sidebar search filter for chat history.
  get filteredConversations(): Conversation[] {
    return this.chatState.getFilteredConversations(this.searchQuery());
  }

  get groupedConversations(): ConversationGroup[] {
    return this.chatState.getGroupedConversations(this.searchQuery());
  }

  get sidebarConversationGroups(): SidebarConversationGroup[] {
    return this.groupedConversations.map((group) => ({
      label: group.label,
      conversations: group.conversations.map((conversation) => ({
        id: conversation.id,
        title: conversation.title,
        isActive: conversation.id === this.activeConversationId()
      }))
    }));
  }

  trackConversationGroup(_index: number, group: ConversationGroup): string {
    return group.label;
  }

  trackConversation(_index: number, conversation: Conversation): string {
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
    if (!target.closest('.conversation-menu')) {
      this.openConversationMenuId.set(null);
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

  openTools(tools: Message[]): void {
    this.selectedTools.set(tools);
  }

  closeTools(): void {
    this.selectedTools.set([]);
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

  goToDashboard(): void {
    this.profileOpen.set(false);
    this.router.navigate(['/dashboard']);
  }

  goHome(): void {
    this.sidebarOpen.set(false);
    this.router.navigate(['/']);
  }

  updateSearch(value: string): void {
    this.searchQuery.set(value);
  }

  formatConversationTime(time: Date): string {
    const value = new Date(time);
    const now = new Date();
    const valueDay = new Date(value.getFullYear(), value.getMonth(), value.getDate());
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.round((today.getTime() - valueDay.getTime()) / 86400000);

    if (diffDays === 0) {
      return new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        minute: '2-digit'
      }).format(value);
    }

    if (diffDays === 1) {
      return 'Yesterday';
    }

    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }).format(value);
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
      // Keep copy feedback local to the container for now.
      this.toasts.update((list) => [
        ...list,
        { id: `${Date.now()}-copy-error`, kind: 'error', text: 'Failed to copy message.' }
      ]);
    }
  }

  // Auto-grow textarea up to a max height while typing.
  onTextareaInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.resizeComposer(target);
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
    this.chatState.openFreshChat();
    this.openConversationMenuId.set(null);
    this.sidebarOpen.set(false);
    this.draftMessage.set('');
    this.stickToBottom = true;
    this.showScrollToBottom.set(false);
    this.resetComposerHeight();
  }

  // Selects a conversation from sidebar and closes mobile sidebar.
  async selectConversation(id: string): Promise<void> {
    this.activeConversationId.set(id);
    this.openConversationMenuId.set(null);
    this.sidebarOpen.set(false);
    // Drafts are intentionally not shared between chats. If the user seeded a
    // prompt from empty state and then switches threads, we should not carry it over.
    this.draftMessage.set('');
    this.resetComposerHeight();
    this.stickToBottom = true;
    this.showScrollToBottom.set(false);

    const conversation = this.conversations().find((conv) => conv.id === id);
    if (!conversation?.backendId || this.streamingConversationId() === id) {
      this.requestBottomScroll('auto');
      return;
    }

    await this.chatState.selectConversation(id);
    this.stickToBottom = true;
    this.showScrollToBottom.set(false);
    this.requestBottomScroll('auto');
  }

  onScroll(): void {
    const scrollElement = this.chatThread?.getScrollElement();
    if (!scrollElement) {
      return;
    }

    const isNearBottom = this.isNearBottom(scrollElement);
    this.stickToBottom = isNearBottom;
    this.showScrollToBottom.set(!isNearBottom);
  }

  pauseAutoFollow(): void {
    if (!this.streaming()) {
      return;
    }

    this.stickToBottom = false;
    this.shouldAutoScroll = false;
    this.showScrollToBottom.set(true);
  }

  scrollToLatest(): void {
    this.stickToBottom = true;
    this.showScrollToBottom.set(false);
    this.scrollToBottom('smooth');
  }

  // Removes a conversation and safely switches active selection.
  async deleteConversation(id: string): Promise<void> {
    await this.chatState.deleteConversation(id);
  }

  openDeleteModal(id: string): void {
    this.openConversationMenuId.set(null);
    this.pendingDeleteConversationId.set(id);
  }

  toggleConversationMenu(id: string, event: Event): void {
    event.stopPropagation();
    const button = event.currentTarget as HTMLElement | null;
    if (!button) {
      this.openConversationMenuId.update((current) => (current === id ? null : id));
      return;
    }

    if (this.openConversationMenuId() === id) {
      this.openConversationMenuId.set(null);
      return;
    }

    const rect = button.getBoundingClientRect();
    const estimatedMenuHeight = 52;
    const gap = 8;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    this.openConversationMenuDirection.set(
      spaceBelow < estimatedMenuHeight + gap && spaceAbove > spaceBelow ? 'up' : 'down'
    );
    this.openConversationMenuId.set(id);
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

  // Click on suggestion card should only seed the composer. The user still decides whether to send it.
  sendSuggestion(suggestion: string): void {
    this.draftMessage.set(suggestion);
    // Let layout settle before measuring, otherwise longer prompts can end up
    // one line short and immediately show a textarea scrollbar.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const composer = this.chatInputBar?.getComposerElement();
        if (!composer) {
          return;
        }

        composer.focus();
        this.resizeComposer(composer);
      });
    });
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
    this.stickToBottom = true;
    this.showScrollToBottom.set(false);
    this.draftMessage.set('');
    this.resetComposerHeight();
    await this.chatState.sendMessage(text, {
      onUserMessageAdded: () => this.requestBottomScroll('auto'),
      onChunk: () => {
        if (this.stickToBottom) {
          this.requestBottomScroll('auto');
        }
      },
      onStreamStateChanged: () => {
        if (this.stickToBottom) {
          this.requestBottomScroll('auto');
        }
      },
      onAssistantMessageAdded: () => {
        if (this.stickToBottom) {
          this.requestBottomScroll('auto');
        }
      }
    });
  }

  // Stop current simulated streaming response.
  abort(): void {
    this.chatState.abortStream();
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

  // Scroll message pane to the latest message/typing state.
  private scrollToBottom(behavior: ScrollBehavior = 'auto'): void {
    const scrollElement = this.chatThread?.getScrollElement();
    if (!scrollElement) {
      return;
    }

    scrollElement.scrollTo({
      top: scrollElement.scrollHeight,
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
    const composer = this.chatInputBar?.getComposerElement();
    if (!composer) {
      return;
    }

    composer.style.height = '40px';
    composer.style.overflowY = 'hidden';
  }

  private getComposerMaxHeight(): number {
    if (typeof window === 'undefined') {
      return 280;
    }

    const viewportHeight = window.innerHeight;
    return Math.max(180, Math.min(360, Math.floor(viewportHeight * 0.3)));
  }

  private resizeComposer(textarea: HTMLTextAreaElement): void {
    const maxHeight = this.getComposerMaxHeight();
    textarea.style.height = '40px';

    const nextHeight = Math.min(textarea.scrollHeight, maxHeight);
    textarea.style.height = `${nextHeight}px`;
    textarea.style.overflowY = textarea.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }

  private bindResizeListeners(): void {
    this.cleanupResizeListeners();

    this.zone.runOutsideAngular(() => {
      const handleMove = (event: MouseEvent) => {
        const nextWidth = this.resizeStartWidth + (event.clientX - this.resizeStartX);
        const clampedWidth = Math.max(220, Math.min(400, nextWidth));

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
