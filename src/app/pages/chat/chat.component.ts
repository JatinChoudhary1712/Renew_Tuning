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
import { NgFor, NgIf } from '@angular/common';
import { AppStateService } from '../../shared/app-state.service';
import { Router } from '@angular/router';
import { LucideAngularModule, Menu, Share2 } from 'lucide-angular';
import { MarkdownRendererService } from '../../shared/markdown-renderer.service';
import { jsPDF } from 'jspdf';
import { ChatSidebarComponent } from './chat-sidebar.component';
import { ChatEmptyStateComponent } from './chat-empty-state.component';
import { ChatThreadComponent } from './chat-thread.component';
import { ChatInputBarComponent } from './chat-input-bar.component';
import { ChatDeleteModalComponent } from './chat-delete-modal.component';
import { ChatToasterComponent } from './chat-toaster.component';
import { ChatToolsModalComponent } from './chat-tools-modal.component';
import { ChatStateService } from './chat-state.service';
import { Conversation, ConversationGroup, Message, MessageGroup, SidebarConversationGroup } from './chat.models';
import { resolveAvatarUrl } from '../../shared/avatar.util';
import { QuotaApiService } from '../../shared/api/quota-api.service';
import { ApiQuota } from '../../shared/api/types';

interface PdfLayoutContext {
  pdf: jsPDF;
  pageWidth: number;
  pageHeight: number;
  marginX: number;
  marginY: number;
  cursorY: number;
}

interface PdfInlineSegment {
  text: string;
  bold?: boolean;
  italic?: boolean;
}

interface EChartsCanvasInstance {
  setOption(option: Record<string, unknown>, notMerge?: boolean): void;
  getDataURL(options?: Record<string, unknown>): string;
  dispose(): void;
  resize(options?: Record<string, unknown>): void;
}

interface EChartsRuntime {
  init(
    element: HTMLDivElement,
    theme?: string | object | null,
    opts?: { renderer?: 'canvas' | 'svg'; width?: number; height?: number }
  ): EChartsCanvasInstance;
}

@Component({
  standalone: true,
  selector: 'app-chat',
  host: {
    class: 'block h-dvh overflow-hidden overscroll-none'
  },
  providers: [ChatStateService],
  imports: [
    NgIf,
    NgFor,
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
  private readonly markdownRenderer = inject(MarkdownRendererService);
  private readonly quotaApi = inject(QuotaApiService);
  private readonly pdfFontBase64 = new Map<string, string>();
  private readonly pdfFontLoadPromises = new Map<string, Promise<string>>();
  private pdfLogoDataUrl: string | null = null;
  private echartsRuntimePromise?: Promise<EChartsRuntime>;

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
  pdfGenerating = signal(false);
  pdfGeneratingLabel = signal<'message' | 'chat'>('message');
  quota = signal<ApiQuota | null>(null);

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
  private interactionPausedUntil = 0;
  private resizeStartX = 0;
  private resizeStartWidth = 272;
  private removeResizeMoveListener?: () => void;
  private removeResizeUpListener?: () => void;
  readonly brandIconUrl = '/renew-logo-full.svg';
  readonly menuIcon = Menu;
  readonly shareIcon = Share2;
  readonly shareOpen = signal(false);
  readonly shareInviteEmail = signal('');
  readonly shareInviteSuccess = signal(false);
  readonly shareLinkCopied = signal(false);

  copyShareLink(): void {
    this.shareLinkCopied.set(true);
    setTimeout(() => this.shareLinkCopied.set(false), 2500);
  }
  readonly shareUsers = signal([
    { initials: 'JC', name: 'Jatin Choudhary', email: 'jatin@tuning.com', role: 'Owner', color: '#73BF44' },
    { initials: 'AS', name: 'Ananya Sharma', email: 'ananya@tuning.com', role: 'Viewer', color: '#3B82F6' },
    { initials: 'RK', name: 'Rahul Kumar', email: 'rahul@tuning.com', role: 'Editor', color: '#8B5CF6' },
  ]);

  addShareUser(): void {
    const email = this.shareInviteEmail().trim();
    if (!email) return;
    const name = email.split('@')[0];
    const initials = name.slice(0, 2).toUpperCase();
    const colors = ['#F59E0B', '#EF4444', '#06B6D4', '#EC4899', '#6366F1'];
    const color = colors[this.shareUsers().length % colors.length];
    this.shareUsers.update(users => [...users, { initials, name, email, role: 'Viewer', color }]);
    this.shareInviteEmail.set('');
    this.shareInviteSuccess.set(true);
    setTimeout(() => this.shareInviteSuccess.set(false), 2500);
  }

  ngOnInit(): void {
    void this.chatState.loadConversationHistory();
    this.loadMyQuota();
  }

  // Active signed-in user data is shared with the dashboard.
  get currentUser() {
    return this.appState.currentUser();
  }

  get messageUsageLabel(): string {
    if (!this.currentUser) {
      return 'No account';
    }

    const quota = this.quota();
    if (!quota) {
      return 'No quota assigned';
    }

    return `${quota.usedCount}/${quota.limit} Messages`;
  }

  get userInitial(): string {
    const user = this.currentUser;
    if (!user) {
      return '?';
    }

    return user.name.trim().charAt(0).toUpperCase() || 'U';
  }

  get userAvatarUrl(): string | null {
    return resolveAvatarUrl(this.currentUser?.avatar);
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

    const quota = this.quota();
    if (quota && quota.isActive === false) {
      return 'Your quota is inactive. Contact an admin to continue chatting.';
    }

    if (quota && quota.usedCount >= quota.limit) {
      return 'You have reached your message limit. Contact an admin to continue chatting.';
    }

    return '';
  }

  get canSend(): boolean {
    return !this.chatRestrictionMessage && !this.streaming() && !this.conversationLoading();
  }

  get isStreamingActiveConversation(): boolean {
    return this.streaming() && this.streamingConversationId() === this.activeConversationId();
  }

  get canDownloadChat(): boolean {
    return !!this.activeConversation?.messages.length && !this.conversationLoading();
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
    if (!target.closest('.profile') && !target.closest('.sidebar-profile')) {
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
      this.pushToast('Failed to copy message.', 'error');
    }
  }

  async downloadMessagePdf(group: MessageGroup): Promise<void> {
    this.pdfGeneratingLabel.set('message');
    this.pdfGenerating.set(true);
    try {
      const pdf = new jsPDF({
        unit: 'pt',
        format: 'a4',
        compress: true
      });
      await Promise.all([this.ensurePdfFonts(pdf), this.ensurePdfLogo()]);

      const layout = {
        pdf,
        pageWidth: pdf.internal.pageSize.getWidth(),
        pageHeight: pdf.internal.pageSize.getHeight(),
        marginX: 48,
        marginY: 52,
        cursorY: 52
      };

      await this.renderPdfAssistantGroup(group, layout);
      this.addPdfPageNumbers(pdf);
      const lastTime = group.messages[group.messages.length - 1]?.time ?? new Date();
      pdf.save(this.buildAssistantPdfFileName(lastTime));
      this.pushToast('PDF downloaded to your browser default Downloads folder.', 'success');
    } catch (error) {
      this.pushToast(this.getPdfFailureMessage(error), 'error');
    } finally {
      this.pdfGenerating.set(false);
    }
  }

  async downloadConversationPdf(): Promise<void> {
    const conversation = this.activeConversation;
    if (!conversation || !conversation.messages.length) {
      this.pushToast('No chat messages are available to download yet.', 'error');
      return;
    }

    this.pdfGeneratingLabel.set('chat');
    this.pdfGenerating.set(true);
    try {
      const pdf = new jsPDF({
        unit: 'pt',
        format: 'a4',
        compress: true
      });
      await Promise.all([this.ensurePdfFonts(pdf), this.ensurePdfLogo()]);

      const layout: PdfLayoutContext = {
        pdf,
        pageWidth: pdf.internal.pageSize.getWidth(),
        pageHeight: pdf.internal.pageSize.getHeight(),
        marginX: 48,
        marginY: 52,
        cursorY: 52
      };

      await this.renderPdfConversation(conversation, layout);
      pdf.save(this.buildConversationPdfFileName(conversation));
      this.pushToast('Chat PDF downloaded to your browser default Downloads folder.', 'success');
    } catch (error) {
      this.pushToast(this.getPdfFailureMessage(error), 'error');
    } finally {
      this.pdfGenerating.set(false);
    }
  }

  private pushToast(text: string, kind: 'success' | 'error' = 'success'): void {
    const id = `toast:${Date.now()}-${Math.random().toString(16).slice(2)}`;
    this.toasts.update((list) => [...list, { id, kind, text }]);

    window.setTimeout(() => {
      this.toasts.update((list) => list.filter((toast) => toast.id !== id));
    }, 2400);
  }

  private async renderPdfAssistantGroup(group: MessageGroup, layout: PdfLayoutContext): Promise<void> {
    const reportTitle = this.extractPdfReportTitle(group.messages);
    const titleFoundInContent = reportTitle !== 'Financial Report';
    const lastTime = group.messages[group.messages.length - 1]?.time ?? new Date();
    this.renderPdfReportHeader(reportTitle, lastTime, layout);
    await this.renderPdfAssistantMessagesInOrder(group.messages, layout, titleFoundInContent);
  }

  private extractPdfReportTitle(messages: Message[]): string {
    for (const message of messages) {
      if (message.role === 'assistant') {
        const match = message.content.match(/^#{1,2}\s+(.+)$/m);
        if (match) {
          return match[1].trim();
        }
      }
    }
    return 'Financial Report';
  }

  private renderPdfReportHeader(title: string, date: Date, layout: PdfLayoutContext): void {
    const { pdf, marginX, pageWidth } = layout;

    // Logo in top-right corner
    const logoWidth = 40;
    const logoHeight = Math.round(logoWidth * (366 / 395));
    if (this.pdfLogoDataUrl) {
      pdf.addImage(this.pdfLogoDataUrl, 'PNG', pageWidth - marginX - logoWidth, layout.cursorY - 10, logoWidth, logoHeight);
    }

    pdf.setFont('ArialUnicode', 'bold');
    pdf.setFontSize(18);
    pdf.setTextColor(22, 36, 28);
    const normalizedTitle = this.normalizePdfText(title);
    const titleMaxWidth = pageWidth - marginX * 2 - logoWidth - 12;
    const titleLines: string[] = pdf.splitTextToSize(normalizedTitle, titleMaxWidth);
    for (const line of titleLines) {
      pdf.text(line, marginX, layout.cursorY);
      layout.cursorY += 24;
    }

    pdf.setFont('ArialUnicode', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(100, 116, 104);
    pdf.text(
      `Generated on ${date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`,
      marginX,
      layout.cursorY
    );
    layout.cursorY += 18;

    pdf.setDrawColor(22, 36, 28);
    pdf.setLineWidth(1.5);
    pdf.line(marginX, layout.cursorY, pageWidth - marginX, layout.cursorY);
    pdf.setLineWidth(1);
    layout.cursorY += 14;

    pdf.setTextColor(35, 49, 41);
  }

  private renderPdfReportScopeBox(listNode: HTMLElement, layout: PdfLayoutContext): void {
    const { pdf, marginX, pageWidth } = layout;
    const boxWidth = pageWidth - marginX * 2;
    const items = Array.from(listNode.querySelectorAll('li')).map((li) => li.textContent?.trim() ?? '').filter(Boolean);
    if (!items.length) return;

    const paddingV = 12;
    const paddingH = 14;
    const titleFontSize = 9;
    const itemFontSize = 8.5;
    const titleH = 16;       // height from top padding to divider top
    const dividerH = 10;     // gap above + line + gap below divider
    const itemLineH = 16;    // per item line height

    const boxHeight = paddingV + titleH + dividerH + items.length * itemLineH + paddingV;

    this.ensurePdfSpace(layout, boxHeight + 14);
    layout.cursorY += 10;

    pdf.setFillColor(245, 249, 246);
    pdf.setDrawColor(196, 214, 202);
    pdf.setLineWidth(0.75);
    pdf.roundedRect(marginX, layout.cursorY, boxWidth, boxHeight, 4, 4, 'FD');

    // Title
    const titleY = layout.cursorY + paddingV + titleFontSize;
    pdf.setFont('ArialUnicode', 'bold');
    pdf.setFontSize(titleFontSize);
    pdf.setTextColor(35, 49, 41);
    pdf.text('Report Scope', marginX + paddingH, titleY);

    // Divider
    const dividerY = layout.cursorY + paddingV + titleH + dividerH / 2;
    pdf.setDrawColor(196, 214, 202);
    pdf.setLineWidth(0.5);
    pdf.line(marginX + paddingH, dividerY, marginX + boxWidth - paddingH, dividerY);

    // Items
    pdf.setFontSize(itemFontSize);
    pdf.setTextColor(55, 75, 62);
    let itemY = layout.cursorY + paddingV + titleH + dividerH + itemFontSize;
    for (const item of items) {
      const colonIdx = item.indexOf(':');
      if (colonIdx > -1) {
        const key = item.slice(0, colonIdx + 1);
        const value = item.slice(colonIdx + 1).trim();
        pdf.setFont('ArialUnicode', 'bold');
        pdf.text(key, marginX + paddingH, itemY);
        const keyWidth = pdf.getTextWidth(key);
        pdf.setFont('ArialUnicode', 'normal');
        pdf.text(` ${value}`, marginX + paddingH + keyWidth, itemY);
      } else {
        pdf.setFont('ArialUnicode', 'normal');
        pdf.text(item, marginX + paddingH, itemY);
      }
      itemY += itemLineH;
    }

    layout.cursorY += boxHeight + 14;
    pdf.setLineWidth(1);
    pdf.setTextColor(35, 49, 41);
  }

  private addPdfPageNumbers(pdf: jsPDF): void {
    const totalPages = pdf.getNumberOfPages();
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const marginX = 48;
    const footerY = pageHeight - 28;

    for (let i = 1; i <= totalPages; i++) {
      pdf.setPage(i);
      pdf.setDrawColor(210, 220, 214);
      pdf.setLineWidth(0.5);
      pdf.line(marginX, footerY - 10, pageWidth - marginX, footerY - 10);
      pdf.setFont('ArialUnicode', 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(140, 155, 145);
      pdf.text('Confidential', marginX, footerY);
      const pageLabel = `Page ${i} of ${totalPages}`;
      const labelWidth = pdf.getTextWidth(pageLabel);
      pdf.text(pageLabel, pageWidth - marginX - labelWidth, footerY);
    }
  }

  private async renderPdfConversation(conversation: Conversation, layout: PdfLayoutContext): Promise<void> {
    this.renderPdfHeader(conversation.createdAt, layout, 'Chat Export');

    const groups = this.buildPdfMessageGroups(conversation.messages);
    for (const [index, group] of groups.entries()) {
      if (index > 0) {
        this.renderPdfConversationDivider(layout);
      }
      await this.renderPdfConversationGroup(group, layout);
    }
  }

  private renderPdfHeader(
    time: Date,
    layout: {
      pdf: jsPDF;
      pageWidth: number;
      pageHeight: number;
      marginX: number;
      marginY: number;
      cursorY: number;
    },
    title = 'Assistant Response',
    subtitle?: string
  ): void {
    const { pdf, marginX, pageWidth } = layout;

    // Logo in top-right corner
    const logoWidth = 40;
    const logoHeight = Math.round(logoWidth * (366 / 395));
    if (this.pdfLogoDataUrl) {
      pdf.addImage(this.pdfLogoDataUrl, 'PNG', pageWidth - marginX - logoWidth, layout.cursorY - 10, logoWidth, logoHeight);
    }

    pdf.setFont('ArialUnicode', 'bold');
    pdf.setFontSize(14);
    pdf.text(title, marginX, layout.cursorY);
    layout.cursorY += 16;

    if (subtitle?.trim()) {
      pdf.setFont('ArialUnicode', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(35, 49, 41);
      pdf.text(subtitle.trim(), marginX, layout.cursorY);
      layout.cursorY += 14;
    }

    pdf.setFont('ArialUnicode', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 104);
    pdf.text(`Generated ${this.formatMessageTime(time)}`, marginX, layout.cursorY);
    layout.cursorY += 20;
    pdf.setTextColor(35, 49, 41);
  }

  private async renderPdfConversationGroup(group: MessageGroup, layout: PdfLayoutContext): Promise<void> {
    const timestamp = group.messages[group.messages.length - 1]?.time;

    this.ensurePdfSpace(layout, 32);
    layout.pdf.setFont('ArialUnicode', 'bold');
    layout.pdf.setFontSize(10);
    layout.pdf.setTextColor(35, 49, 41);
    layout.pdf.text(group.kind === 'user' ? 'You' : 'Assistant', layout.marginX, layout.cursorY);

    if (timestamp) {
      layout.pdf.setFont('ArialUnicode', 'normal');
      layout.pdf.setFontSize(7.5);
      layout.pdf.setTextColor(100, 116, 104);
      layout.pdf.text(this.formatMessageTime(timestamp), layout.marginX, layout.cursorY + 13);
    }

    layout.cursorY += 30;
    layout.pdf.setTextColor(35, 49, 41);

    if (group.kind === 'user') {
      this.renderPdfRichText([{ text: group.messages[0]?.content ?? '' }], layout, {
        fontSize: 9.5,
        lineHeight: 15,
        spacingAfter: 6
      });
      return;
    }

    await this.renderPdfAssistantMessagesInOrder(group.messages, layout);
  }

  private async renderPdfAssistantMessagesInOrder(
    messages: Message[],
    layout: PdfLayoutContext,
    skipFirstHeading = false
  ): Promise<void> {
    let assistantBuffer = '';
    let firstHeadingSkipped = false;
    let skipNextHr = false;
    let scopeBoxRendered = false;

    const flushAssistantBuffer = async (): Promise<void> => {
      if (!assistantBuffer.trim()) {
        assistantBuffer = '';
        return;
      }

      const renderedHtml = await this.markdownRenderer.render(assistantBuffer);
      const parser = new DOMParser();
      const documentNode = parser.parseFromString(`<div class="markdown-body">${renderedHtml}</div>`, 'text/html');
      const root = documentNode.body.firstElementChild;
      if (root) {
        const children = Array.from(root.children) as HTMLElement[];

        // Scan all children for "Filters Applied:" + <ul> pattern at any position
        let filtersIndex = -1;
        for (let i = 0; i < children.length - 1; i++) {
          if (
            /^(?:p|h[1-6])$/.test(children[i].tagName.toLowerCase()) &&
            /filters\s+(?:applied|used)/i.test(children[i].textContent ?? '') &&
            children[i + 1].tagName.toLowerCase() === 'ul'
          ) {
            filtersIndex = i;
            break;
          }
        }

        for (let i = 0; i < children.length; i++) {
          const node = children[i];
          const tag = node.tagName.toLowerCase();

          // Filters section: skip label node, render its <ul> as the green box
          if (i === filtersIndex) continue;
          if (filtersIndex >= 0 && i === filtersIndex + 1) {
            this.renderPdfReportScopeBox(node, layout);
            scopeBoxRendered = true;
            continue;
          }

          // Skip HRs that appear before the first heading
          if (skipFirstHeading && !firstHeadingSkipped && tag === 'hr') continue;

          // Skip the first H1/H2 (already rendered as report header)
          if (skipFirstHeading && !firstHeadingSkipped && /^h[1-2]$/.test(tag)) {
            firstHeadingSkipped = true;
            skipNextHr = true;
            // If a scope box was rendered above this heading, restore the heading's
            // spacingBefore so the content that follows has proper breathing room.
            if (scopeBoxRendered) {
              layout.cursorY += 22;
            }
            continue;
          }

          // Skip the single HR immediately after the skipped heading
          if (skipNextHr) {
            skipNextHr = false;
            if (tag === 'hr') continue;
          }

          this.renderPdfNode(node, layout);
        }
      }

      assistantBuffer = '';
    };

    for (const message of messages) {
      if (message.role === 'assistant') {
        assistantBuffer += message.content;
        continue;
      }

      if (message.role === 'chart') {
        await flushAssistantBuffer();
        if (message.echarts?.length) {
          layout.cursorY += 14;
          for (let ci = 0; ci < message.echarts.length; ci++) {
            await this.renderPdfChart(message.echarts[ci], layout);
            layout.cursorY += ci < message.echarts.length - 1 ? 30 : 14;
          }
        }
        continue;
      }

      if (message.role === 'table') {
        await flushAssistantBuffer();
        this.renderPdfStructuredTable(message.tableData ?? message.content, layout);
      }
    }

    await flushAssistantBuffer();
  }

  private renderPdfConversationDivider(layout: PdfLayoutContext): void {
    this.ensurePdfSpace(layout, 18);
    layout.cursorY += 4;
    layout.pdf.setDrawColor(228, 236, 231);
    layout.pdf.setLineWidth(0.75);
    layout.pdf.line(layout.marginX, layout.cursorY, layout.pageWidth - layout.marginX, layout.cursorY);
    layout.cursorY += 14;
    layout.pdf.setLineWidth(1);
  }

  private renderPdfNode(node: HTMLElement, layout: PdfLayoutContext): void {
    const tag = node.tagName.toLowerCase();

    if (tag === 'table') {
      this.renderPdfTable(node as HTMLTableElement, layout);
      layout.cursorY += 14;
      return;
    }

    if (tag === 'pre') {
      this.renderPdfCodeBlock(node, layout);
      layout.cursorY += 14;
      return;
    }

    if (tag === 'blockquote') {
      this.renderPdfBlockquote(node, layout);
      layout.cursorY += 14;
      return;
    }

    if (tag === 'ul' || tag === 'ol') {
      this.renderPdfList(node, layout, tag === 'ol');
      layout.cursorY += 14;
      return;
    }

    if (tag === 'hr') {
      this.ensurePdfSpace(layout, 40);
      layout.cursorY += 8;
      layout.pdf.setDrawColor(216, 231, 220);
      layout.pdf.line(layout.marginX, layout.cursorY, layout.pageWidth - layout.marginX, layout.cursorY);
      layout.cursorY += 22;
      return;
    }

    const segments = this.extractInlineSegments(node);
    if (!segments.some((segment) => segment.text.trim())) {
      return;
    }

    const headingLevel = /^h[1-6]$/.test(tag) ? Number(tag[1]) : null;
    const headingStyles = {
      1: { fontSize: 15, lineHeight: 21, spacingBefore: 22, spacingAfter: 6 },
      2: { fontSize: 13, lineHeight: 19, spacingBefore: 20, spacingAfter: 6 },
      3: { fontSize: 12, lineHeight: 17, spacingBefore: 16, spacingAfter: 5 },
      4: { fontSize: 11, lineHeight: 16, spacingBefore: 12, spacingAfter: 4 },
      5: { fontSize: 10.5, lineHeight: 15, spacingBefore: 10, spacingAfter: 4 },
      6: { fontSize: 10,   lineHeight: 14, spacingBefore: 10, spacingAfter: 4 }
    } as const;
    const selectedHeadingStyle = headingLevel ? headingStyles[headingLevel as keyof typeof headingStyles] : null;

    if (selectedHeadingStyle) {
      // Minimum body height that must fit below the heading on the same page.
      // For major headings (H1-H3) require more; minor headings (H4-H6) require less.
      // ~80pt ≈ table header + 3 rows OR ~5 lines of text.
      // ~50pt ≈ 3 lines of text (enough for any body type).
      const minBodyAfter = headingLevel !== null && headingLevel <= 3 ? 100 : 60;
      this.ensurePdfSpace(
        layout,
        selectedHeadingStyle.spacingBefore + selectedHeadingStyle.lineHeight + minBodyAfter
      );
      layout.cursorY += selectedHeadingStyle.spacingBefore;
    }

    this.renderPdfRichText(segments, layout, {
      fontSize: selectedHeadingStyle?.fontSize ?? 9.5,
      lineHeight: selectedHeadingStyle?.lineHeight ?? 15,
      spacingAfter: selectedHeadingStyle?.spacingAfter ?? 8,
      forceBold: !!headingLevel
    });
  }

  private renderPdfRichText(
    segments: PdfInlineSegment[],
    layout: PdfLayoutContext,
    options: {
      fontSize: number;
      lineHeight: number;
      indent?: number;
      spacingAfter?: number;
      forceBold?: boolean;
    }
  ): void {
    const { pdf, marginX, pageWidth } = layout;
    const indent = options.indent ?? 0;
    const maxWidth = pageWidth - marginX * 2 - indent;
    const lines = this.wrapInlineSegments(pdf, segments, maxWidth, options.fontSize, !!options.forceBold);
    pdf.setTextColor(35, 49, 41);
    pdf.setFontSize(options.fontSize);

    const lastLineAdvance = Math.ceil(options.fontSize * 1.2);

    lines.forEach((line, lineIndex) => {
      this.ensurePdfSpace(layout, options.lineHeight);
      let cursorX = marginX + indent;
      for (const segment of line) {
        const style = this.resolvePdfTextStyle(segment, !!options.forceBold);
        pdf.setFont('ArialUnicode', style);
        pdf.text(segment.text, cursorX, layout.cursorY);
        cursorX += this.measurePdfText(pdf, segment.text, options.fontSize, style);
      }
      layout.cursorY += lineIndex < lines.length - 1 ? options.lineHeight : lastLineAdvance;
    });

    layout.cursorY += options.spacingAfter ?? 0;
  }

  private renderPdfList(node: HTMLElement, layout: PdfLayoutContext, ordered: boolean): void {
    const items = Array.from(node.children);
    items.forEach((child, index) => {
      const marker = ordered ? `${index + 1}. ` : '• ';
      const markerSegments: PdfInlineSegment[] = [{ text: marker, bold: true }];
      const contentSegments = this.extractInlineSegments(child as HTMLElement);
      this.renderPdfRichText([...markerSegments, ...contentSegments], layout, {
        fontSize: 9.5,
        lineHeight: 15,
        indent: 14,
        spacingAfter: index < items.length - 1 ? 6 : 0
      });
    });
  }

  private renderPdfBlockquote(node: HTMLElement, layout: PdfLayoutContext): void {
    const segments = this.extractInlineSegments(node);
    if (!segments.some((segment) => segment.text.trim())) {
      return;
    }

    const startY = layout.cursorY;
    this.renderPdfRichText(segments, layout, {
      fontSize: 9.5,
      lineHeight: 15,
      indent: 18,
      spacingAfter: 6
    });
    layout.pdf.setDrawColor(216, 231, 220);
    layout.pdf.setLineWidth(2);
    layout.pdf.line(layout.marginX + 6, startY - 10, layout.marginX + 6, layout.cursorY - 12);
    layout.pdf.setLineWidth(1);
  }

  private renderPdfCodeBlock(node: HTMLElement, layout: PdfLayoutContext): void {
    const text = this.extractNodeText(node).replace(/\t/g, '  ').trim();
    const { pdf, marginX, pageWidth } = layout;
    const fontSize = 8;
    const lineHeight = 12;
    const maxWidth = pageWidth - marginX * 2 - 24;
    const lines = pdf.splitTextToSize(text, maxWidth);
    const height = lines.length * lineHeight + 20;

    this.ensurePdfSpace(layout, height + 8);
    pdf.setFillColor(15, 23, 42);
    pdf.roundedRect(marginX, layout.cursorY, pageWidth - marginX * 2, height, 12, 12, 'F');
    pdf.setTextColor(226, 232, 240);
    pdf.setFont('ArialUnicode', 'normal');
    pdf.setFontSize(fontSize);

    let textY = layout.cursorY + 16;
    (lines as string[]).forEach((line: string) => {
      pdf.text(line, marginX + 12, textY);
      textY += lineHeight;
    });

    layout.cursorY += height + 8;
    pdf.setTextColor(35, 49, 41);
  }

  private renderPdfTable(table: HTMLTableElement, layout: PdfLayoutContext): void {
    const rows = Array.from(table.querySelectorAll('tr')).map((row) =>
      Array.from(row.children).map((cell) => this.extractNodeText(cell as HTMLElement).trim())
    );

    this.renderPdfTableRows(rows, layout);
  }

  private renderPdfTableRows(rows: string[][], layout: PdfLayoutContext): void {
    if (!rows.length) {
      return;
    }

    const { pdf, marginX, pageWidth } = layout;
    const tableWidth = pageWidth - marginX * 2;
    const fontSize = 8.5;
    const lineHeight = 12;
    const cellPadX = 6;
    const cellPadY = 5;
    const columnWidths = this.calculatePdfTableColumnWidths(pdf, rows, tableWidth, fontSize);
    const headerRow = rows[0];

    const colCount = Math.max(...rows.map((row) => row.length));
    const isNumericCell = (text: string): boolean => /^-?[\d,]+(\.\d+)?$/.test(text.trim());
    const columnAlignments = Array.from({ length: colCount }, (_, colIndex) => {
      if (colIndex === 0) return 'left';
      const dataCells = rows.slice(1).map((row) => (row[colIndex] ?? '').trim()).filter(Boolean);
      const numericCount = dataCells.filter((cell) => isNumericCell(cell)).length;
      return numericCount > dataCells.length * 0.6 ? 'right' : 'left';
    });

    const renderTableRow = (row: string[], isHeader: boolean): void => {
      const wrapBuffer = isHeader ? (cellPadX * 2) + 12 : (cellPadX * 2);
      
      const cellLines = row.map((cell, cellIndex) =>
        pdf.splitTextToSize(cell || ' ', Math.max(30, columnWidths[cellIndex] - wrapBuffer))
      );
      const rowHeight = Math.max(...cellLines.map((lines) => lines.length), 1) * lineHeight + cellPadY * 2;

      this.ensurePdfSpace(layout, rowHeight + 2);

      let cellX = marginX;
      row.forEach((_, cellIndex) => {
        pdf.setDrawColor(200, 212, 204);
        if (isHeader) {
          pdf.setFillColor(35, 49, 41);
        } else {
          pdf.setFillColor(255, 255, 255);
        }
        pdf.rect(cellX, layout.cursorY, columnWidths[cellIndex], rowHeight, 'FD');
        pdf.setFont('ArialUnicode', isHeader ? 'bold' : 'normal');
        pdf.setFontSize(fontSize);
        pdf.setTextColor(isHeader ? 255 : 35, isHeader ? 255 : 49, isHeader ? 255 : 41);

        const align = columnAlignments[cellIndex] ?? 'left';
        let textY = layout.cursorY + cellPadY + fontSize * 0.85;
        (cellLines[cellIndex] as string[]).forEach((line: string) => {
          if (align === 'right') {
            pdf.text(line, cellX + columnWidths[cellIndex] - cellPadX, textY, { align: 'right' });
          } else {
            pdf.text(line, cellX + cellPadX, textY);
          }
          textY += lineHeight;
        });

        cellX += columnWidths[cellIndex];
      });

      layout.cursorY += rowHeight;
    };

    // Ensure header + at least 3 data rows fit before starting the table on this page
    const MIN_ROWS_BEFORE_BREAK = 3;
    
    const headerWrapBuffer = (cellPadX * 2) + 12;
    const headerCellLines = headerRow.map((cell, ci) =>
      pdf.splitTextToSize(cell || ' ', Math.max(30, columnWidths[ci] - headerWrapBuffer))
    );
    
    const headerRowHeight = Math.max(...headerCellLines.map((l) => l.length), 1) * lineHeight + cellPadY * 2;
    const minDataRows = Math.min(MIN_ROWS_BEFORE_BREAK, rows.length - 1);
    let minRequiredHeight = headerRowHeight + 2;
    for (let i = 1; i <= minDataRows; i++) {
      const cl = rows[i].map((cell, ci) =>
        pdf.splitTextToSize(cell || ' ', Math.max(30, columnWidths[ci] - cellPadX * 2))
      );
      minRequiredHeight += Math.max(...cl.map((l) => l.length), 1) * lineHeight + cellPadY * 2 + 2;
    }
    if (minRequiredHeight > layout.pageHeight - layout.marginY - layout.cursorY) {
      layout.pdf.addPage();
      layout.cursorY = layout.marginY;
    }

    renderTableRow(headerRow, true);

    for (let rowIndex = 1; rowIndex < rows.length; rowIndex++) {
      const cellLines = rows[rowIndex].map((cell, cellIndex) =>
        pdf.splitTextToSize(cell || ' ', Math.max(30, columnWidths[cellIndex] - cellPadX * 2))
      );
      const rowHeight = Math.max(...cellLines.map((lines) => lines.length), 1) * lineHeight + cellPadY * 2;
      const spaceLeft = layout.pageHeight - layout.marginY - layout.cursorY;

      if (rowHeight + 2 > spaceLeft) {
        layout.pdf.addPage();
        layout.cursorY = layout.marginY;
        renderTableRow(headerRow, true);
      }

      renderTableRow(rows[rowIndex], false);

      if (rowIndex % 2 === 0) {
        const lastRowY = layout.cursorY - rowHeight;
        pdf.setFillColor(245, 249, 246);
        pdf.rect(marginX, lastRowY, tableWidth, rowHeight, 'F');

        let cellX = marginX;
        rows[rowIndex].forEach((_, cellIndex) => {
          pdf.setDrawColor(200, 212, 204);
          pdf.rect(cellX, lastRowY, columnWidths[cellIndex], rowHeight, 'D');
          cellX += columnWidths[cellIndex];
        });

        cellX = marginX;
        rows[rowIndex].forEach((_, cellIndex) => {
          pdf.setFont('ArialUnicode', 'normal');
          pdf.setFontSize(fontSize);
          pdf.setTextColor(35, 49, 41);
          const align = columnAlignments[cellIndex] ?? 'left';
          let textY = lastRowY + cellPadY + fontSize * 0.85;
          (cellLines[cellIndex] as string[]).forEach((line: string) => {
            if (align === 'right') {
              pdf.text(line, cellX + columnWidths[cellIndex] - cellPadX, textY, { align: 'right' });
            } else {
              pdf.text(line, cellX + cellPadX, textY);
            }
            textY += lineHeight;
          });
          cellX += columnWidths[cellIndex];
        });
      }
    }

    pdf.setTextColor(35, 49, 41);
  }

  private renderPdfStructuredTable(data: unknown, layout: PdfLayoutContext): void {
    const rows = this.buildPdfTableRowsFromStructuredData(data);
    if (!rows.length) {
      return;
    }

    layout.cursorY += 10;
    this.renderPdfTableRows(rows, layout);
    layout.cursorY += 18;
  }

  private buildPdfTableRowsFromStructuredData(data: unknown): string[][] {
    const normalized = this.normalizeStructuredTableRoot(data);
    if (!normalized) {
      return [];
    }

    if (!Array.isArray(normalized) && this.isPlainPdfObject(normalized['pl_detailed'])) {
      return this.buildPdfStatementRows(normalized['pl_detailed']);
    }

    const records = Array.isArray(normalized) ? normalized : [normalized];
    const objectRecords = records.filter((item): item is Record<string, unknown> => this.isPlainPdfObject(item));
    if (!objectRecords.length) {
      return [];
    }

    const labelKey = this.pickPdfTableLabelKey(objectRecords[0]);
    const columnKeys = Array.from(
      new Set(
        objectRecords.flatMap((record) =>
          Object.keys(record).filter((key) => key !== labelKey)
        )
      )
    );

    const header = [this.humanizePdfKey(labelKey), ...columnKeys.map((key) => this.humanizePdfKey(key))];
    const rows = objectRecords.map((record) => [
      this.formatPdfScalar(record[labelKey]),
      ...columnKeys.map((key) => this.formatPdfScalar(record[key]))
    ]);

    return [header, ...rows];
  }

  private buildPdfStatementRows(input: Record<string, unknown>): string[][] {
    const periods = this.extractPdfStatementPeriods(input);
    if (!periods.length) {
      return [];
    }

    const rows: string[][] = [['Line Item', ...periods]];

    const walk = (value: unknown, depth: number): void => {
      if (!this.isPlainPdfObject(value)) {
        return;
      }

      for (const [key, raw] of Object.entries(value)) {
        if (key === 'end_period') {
          continue;
        }

        if (this.isPdfStatementValueRow(raw, periods)) {
          rows.push([
            `${'  '.repeat(depth)}${this.humanizePdfKey(key)}`,
            ...periods.map((period) => this.formatPdfScalar((raw as Record<string, unknown>)[period]))
          ]);
          continue;
        }

        if (this.isPlainPdfObject(raw)) {
          rows.push([this.humanizePdfKey(key), ...periods.map(() => '')]);
          walk(raw, depth + 1);
        }
      }
    };

    walk(input, 0);
    return rows;
  }

  private normalizeStructuredTableRoot(value: unknown): Record<string, unknown> | Record<string, unknown>[] | null {
    if (value == null) {
      return null;
    }

    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) {
        return null;
      }

      try {
        const parsed = JSON.parse(trimmed);
        if (this.isPlainPdfObject(parsed) || Array.isArray(parsed)) {
          return parsed as Record<string, unknown> | Record<string, unknown>[];
        }
      } catch {
        return [{ value: trimmed }];
      }
    }

    if (this.isPlainPdfObject(value)) {
      return value;
    }

    if (Array.isArray(value)) {
      return value.filter((item): item is Record<string, unknown> => this.isPlainPdfObject(item));
    }

    return [{ value }];
  }

  private pickPdfTableLabelKey(record: Record<string, unknown>): string {
    const preferred = ['label', 'name', 'title', 'entity', 'item'];
    for (const key of preferred) {
      if (key in record) {
        return key;
      }
    }

    return Object.keys(record)[0] ?? 'label';
  }

  private extractPdfStatementPeriods(input: Record<string, unknown>): string[] {
    const found = new Set<string>();

    const visit = (value: unknown): void => {
      if (!this.isPlainPdfObject(value)) {
        return;
      }

      for (const [key, child] of Object.entries(value)) {
        if (key === 'end_period') {
          continue;
        }

        if (this.isPlainPdfObject(child)) {
          const keys = Object.keys(child);
          if (keys.length && keys.every((entry) => !this.isPlainPdfObject(child[entry]))) {
            keys.forEach((entry) => found.add(entry));
          } else {
            visit(child);
          }
        }
      }
    };

    visit(input);
    return Array.from(found);
  }

  private isPdfStatementValueRow(value: unknown, periods: string[]): value is Record<string, unknown> {
    return this.isPlainPdfObject(value) && periods.some((period) => period in value);
  }

  private humanizePdfKey(value: string): string {
    return value
      .replace(/_/g, ' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\b\w/g, (match) => match.toUpperCase());
  }

  private formatPdfScalar(value: unknown): string {
    if (value == null || value === '') {
      return '';
    }

    if (typeof value === 'number' && Number.isFinite(value)) {
      return Math.abs(value) >= 1000 ? value.toLocaleString('en-US') : `${value}`;
    }

    if (typeof value === 'boolean') {
      return value ? 'Yes' : 'No';
    }

    if (Array.isArray(value)) {
      return value.map((entry) => this.formatPdfScalar(entry)).join(', ');
    }

    if (this.isPlainPdfObject(value)) {
      try {
        return JSON.stringify(value);
      } catch {
        return '[Object]';
      }
    }

    return String(value);
  }

  private isPlainPdfObject(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  private async renderPdfChart(spec: Record<string, unknown>, layout: PdfLayoutContext): Promise<void> {
    const chartCanvas = await this.renderChartToCanvas(spec);
    const usableWidth = layout.pageWidth - layout.marginX * 2;
    const chartRatio = chartCanvas.height / chartCanvas.width || 0.66;
    const renderWidth = usableWidth;
    const renderHeight = renderWidth * chartRatio;

    const spaceLeft = layout.pageHeight - layout.marginY - layout.cursorY;
    if (renderHeight + 8 > spaceLeft) {
      layout.pdf.addPage();
      layout.cursorY = layout.marginY;
    }

    const imageData = chartCanvas.toDataURL('image/png');
    const offsetX = layout.marginX;
    layout.pdf.addImage(imageData, 'PNG', offsetX, layout.cursorY, renderWidth, renderHeight, undefined, 'FAST');
    layout.cursorY += renderHeight;
  }

  private buildPdfMessageGroups(messages: Message[]): MessageGroup[] {
    const groups: MessageGroup[] = [];

    for (const message of messages) {
      if (message.role === 'user') {
        groups.push({ kind: 'user', messages: [message] });
        continue;
      }

      const previous = groups[groups.length - 1];
      if (previous?.kind === 'assistant') {
        previous.messages.push(message);
        continue;
      }

      groups.push({ kind: 'assistant', messages: [message] });
    }

    return groups;
  }

  private ensurePdfSpace(layout: PdfLayoutContext, requiredHeight: number): void {
    if (layout.cursorY + requiredHeight <= layout.pageHeight - layout.marginY) {
      return;
    }

    layout.pdf.addPage();
    layout.cursorY = layout.marginY;
  }

  private extractNodeText(node: HTMLElement): string {
    const clone = node.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('button').forEach((button) => button.remove());
    const text =
      clone.textContent?.replace(/\s+\n/g, '\n').replace(/\n\s+/g, '\n').replace(/\s{2,}/g, ' ') ?? '';
    return this.normalizePdfText(text);
  }

  private extractInlineSegments(node: Node, inheritedStyle: { bold?: boolean; italic?: boolean } = {}): PdfInlineSegment[] {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = this.normalizePdfText((node.textContent ?? '').replace(/\s+/g, ' '));
      return text ? [{ text, ...inheritedStyle }] : [];
    }

    if (!(node instanceof HTMLElement)) {
      return [];
    }

    if (node.tagName.toLowerCase() === 'br') {
      return [{ text: '\n', ...inheritedStyle }];
    }

    const nextStyle = {
      bold: inheritedStyle.bold || ['strong', 'b'].includes(node.tagName.toLowerCase()),
      italic: inheritedStyle.italic || ['em', 'i'].includes(node.tagName.toLowerCase())
    };

    return Array.from(node.childNodes).flatMap((child) => this.extractInlineSegments(child, nextStyle));
  }

  private wrapInlineSegments(
    pdf: jsPDF,
    segments: PdfInlineSegment[],
    maxWidth: number,
    fontSize: number,
    forceBold: boolean
  ): PdfInlineSegment[][] {
    const tokens = segments.flatMap((segment) => this.segmentToWrappedTokens(segment));
    const lines: PdfInlineSegment[][] = [];
    let currentLine: PdfInlineSegment[] = [];
    let currentWidth = 0;

    for (const token of tokens) {
      if (token.text === '\n') {
        if (currentLine.length) {
          lines.push(this.trimTrailingWhitespaceSegments(currentLine));
          currentLine = [];
          currentWidth = 0;
        }
        continue;
      }

      const text = currentLine.length ? token.text : token.text.replace(/^\s+/, '');
      if (!text) {
        continue;
      }

      const nextToken: PdfInlineSegment = { ...token, text };
      const style = this.resolvePdfTextStyle(nextToken, forceBold);
      const width = this.measurePdfText(pdf, nextToken.text, fontSize, style);

      if (currentLine.length && currentWidth + width > maxWidth && nextToken.text.trim()) {
        lines.push(this.trimTrailingWhitespaceSegments(currentLine));
        currentLine = [];
        currentWidth = 0;
        nextToken.text = nextToken.text.replace(/^\s+/, '');
      }

      if (!nextToken.text) {
        continue;
      }

      const adjustedStyle = this.resolvePdfTextStyle(nextToken, forceBold);
      const adjustedWidth = this.measurePdfText(pdf, nextToken.text, fontSize, adjustedStyle);
      currentLine.push(nextToken);
      currentWidth += adjustedWidth;
    }

    if (currentLine.length) {
      lines.push(this.trimTrailingWhitespaceSegments(currentLine));
    }

    return lines.length ? lines : [[{ text: '', bold: forceBold }]];
  }

  private segmentToWrappedTokens(segment: PdfInlineSegment): PdfInlineSegment[] {
    return segment.text
      .split(/(\n|\s+)/)
      .filter((piece) => piece.length > 0)
      .map((piece) => ({ ...segment, text: piece }));
  }

  private trimTrailingWhitespaceSegments(segments: PdfInlineSegment[]): PdfInlineSegment[] {
    const trimmed = [...segments];
    while (trimmed.length && !trimmed[trimmed.length - 1].text.trim()) {
      trimmed.pop();
    }
    return trimmed;
  }

  private resolvePdfTextStyle(
    segment: PdfInlineSegment,
    forceBold: boolean
  ): 'normal' | 'bold' | 'italic' | 'bolditalic' {
    const bold = forceBold || !!segment.bold;
    const italic = !!segment.italic;

    if (bold && italic) {
      return 'bolditalic';
    }
    if (bold) {
      return 'bold';
    }
    if (italic) {
      return 'italic';
    }
    return 'normal';
  }

  private measurePdfText(
    pdf: jsPDF,
    text: string,
    fontSize: number,
    style: 'normal' | 'bold' | 'italic' | 'bolditalic'
  ): number {
    pdf.setFont('ArialUnicode', style);
    pdf.setFontSize(fontSize);
    return pdf.getTextWidth(text);
  }

  private calculatePdfTableColumnWidths(
    pdf: jsPDF,
    rows: string[][],
    tableWidth: number,
    fontSize: number
  ): number[] {
    const colCount = Math.max(...rows.map((row) => row.length));
    
    const averageColumnWidth = tableWidth / colCount;
    const maxHeaderWidth = averageColumnWidth * 1.5; 
    const minCellWidth = 40; // Hard floor for data columns

    let rawWidths = Array.from({ length: colCount }, (_, index) => {
      const widestCell = Math.max(
        ...rows.map((row, rowIndex) => {
          const cell = row[index] ?? '';
          const style = rowIndex === 0 ? 'bold' : 'normal';
          let width = this.measurePdfText(pdf, cell || ' ', fontSize, style) + 16; // text + padding
          
          // Force header text to wrap so it doesn't artificially stretch the column
          if (rowIndex === 0) {
            width = Math.min(width, maxHeaderWidth);
          }
          return width;
        })
      );
      return Math.max(minCellWidth, widestCell);
    });

    const totalWidth = rawWidths.reduce((sum, width) => sum + width, 0);

    if (totalWidth <= tableWidth) {
      // If we have extra space, distribute the remainder evenly
      const spare = (tableWidth - totalWidth) / colCount;
      return rawWidths.map((width) => width + spare);
    } else {
      // STRICT SCALING: If the table is wider than the page, scale all columns down perfectly.
      // We removed the Math.max() clamp here so the total sum strictly matches tableWidth.
      const scale = tableWidth / totalWidth;
      return rawWidths.map((width) => width * scale);
    }
  }

  private normalizePdfText(value: string): string {
    return value
      .replace(/\u00A0|\u2007|\u202F/g, ' ')
      .replace(/\u2013|\u2014/g, '-')
      .replace(/\u2018|\u2019/g, "'")
      .replace(/\u201C|\u201D/g, '"')
      .replace(/\u2026/g, '...')
      .replace(/\s{2,}/g, ' ');
  }

  private async renderChartToCanvas(option: Record<string, unknown>): Promise<HTMLCanvasElement> {
    const echarts = await this.ensureEChartsRuntime();
    const { width, height } = this.getPdfChartSize(option);
    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.left = '-10000px';
    container.style.top = '0';
    container.style.width = `${width}px`;
    container.style.height = `${height}px`;
    container.style.pointerEvents = 'none';
    container.style.opacity = '0';
    document.body.appendChild(container);

    let chart: EChartsCanvasInstance | null = null;
    try {
      chart = echarts.init(container, null, {
        renderer: 'canvas',
        width,
        height
      });
      chart.setOption(structuredClone(option), true);
      chart.resize({ width, height });

      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve());
        });
      });

      const imageData = chart.getDataURL({
        type: 'png',
        pixelRatio: 3,
        backgroundColor: '#ffffff'
      });

      return await this.imageDataToCanvas(imageData);
    } finally {
      chart?.dispose();
      container.remove();
    }
  }

  private async ensureEChartsRuntime(): Promise<EChartsRuntime> {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      throw new Error('ECharts requires a browser environment.');
    }

    const existingRuntime = (window as Window & { echarts?: EChartsRuntime }).echarts;
    if (existingRuntime) {
      return existingRuntime;
    }

    if (this.echartsRuntimePromise) {
      return this.echartsRuntimePromise;
    }

    this.echartsRuntimePromise = new Promise<EChartsRuntime>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/echarts@5/dist/echarts.min.js';
      script.async = true;
      script.onload = () => {
        const runtime = (window as Window & { echarts?: EChartsRuntime }).echarts;
        if (runtime) {
          resolve(runtime);
          return;
        }

        reject(new Error('ECharts failed to initialize.'));
      };
      script.onerror = () => reject(new Error('Failed to load ECharts.'));
      document.head.appendChild(script);
    });

    return this.echartsRuntimePromise;
  }

  private getPdfChartSize(option: Record<string, unknown>): { width: number; height: number } {
    const xAxis = this.getFirstPdfChartAxis(option['xAxis']);
    const yAxis = this.getFirstPdfChartAxis(option['yAxis']);
    const xCategoryCount = this.getPdfChartAxisCategoryCount(xAxis);
    const yCategoryCount = this.getPdfChartAxisCategoryCount(yAxis);
    const seriesType = this.getPdfChartSeriesType(option);

    const isPieChart = xCategoryCount === 0 && yCategoryCount === 0;
    const width = isPieChart
      ? 800
      : Math.max(800, xCategoryCount > 0 ? 220 + xCategoryCount * (seriesType === 'bar' ? 64 : 76) : 800);
    const height = isPieChart
      ? 540
      : Math.max(
          520,
          yCategoryCount > 0 ? 220 + yCategoryCount * 34 : 0,
          xCategoryCount > 10 ? 500 + Math.max(0, xCategoryCount - 10) * 12 : 0
        );

    return { width, height };
  }

  private getFirstPdfChartAxis(axis: unknown): Record<string, unknown> | null {
    if (Array.isArray(axis)) {
      const firstAxis = axis.find(
        (entry): entry is Record<string, unknown> =>
          !!entry && typeof entry === 'object' && !Array.isArray(entry)
      );
      return firstAxis ?? null;
    }

    if (axis && typeof axis === 'object' && !Array.isArray(axis)) {
      return axis as Record<string, unknown>;
    }

    return null;
  }

  private getPdfChartAxisCategoryCount(axis: Record<string, unknown> | null): number {
    if (!axis || axis['type'] !== 'category') {
      return 0;
    }

    const data = axis['data'];
    return Array.isArray(data) ? data.length : 0;
  }

  private getPdfChartSeriesType(option: Record<string, unknown>): string | null {
    const series = option['series'];
    if (!Array.isArray(series)) {
      return null;
    }

    for (const entry of series) {
      if (entry && typeof entry === 'object' && typeof (entry as Record<string, unknown>)['type'] === 'string') {
        return (entry as Record<string, unknown>)['type'] as string;
      }
    }

    return null;
  }

  private async imageDataToCanvas(imageData: string): Promise<HTMLCanvasElement> {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const nextImage = new Image();
      nextImage.onload = () => resolve(nextImage);
      nextImage.onerror = () => reject(new Error('Failed to decode chart image.'));
      nextImage.src = imageData;
    });

    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth || image.width;
    canvas.height = image.naturalHeight || image.height;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Failed to create export canvas.');
    }

    context.drawImage(image, 0, 0);
    return canvas;
  }

  private async ensurePdfFonts(pdf: jsPDF): Promise<void> {
    const [normalBase64, boldBase64, italicBase64, boldItalicBase64] = await Promise.all([
      this.loadPdfFontBase64('georgia.ttf'),
      this.loadPdfFontBase64('georgia-bold.ttf'),
      this.loadPdfFontBase64('georgia-italic.ttf'),
      this.loadPdfFontBase64('georgia-bold-italic.ttf')
    ]);

    pdf.addFileToVFS('Georgia.ttf', normalBase64);
    pdf.addFont('Georgia.ttf', 'ArialUnicode', 'normal', 'Identity-H');
    pdf.addFileToVFS('Georgia-Bold.ttf', boldBase64);
    pdf.addFont('Georgia-Bold.ttf', 'ArialUnicode', 'bold', 'Identity-H');
    pdf.addFileToVFS('Georgia-Italic.ttf', italicBase64);
    pdf.addFont('Georgia-Italic.ttf', 'ArialUnicode', 'italic', 'Identity-H');
    pdf.addFileToVFS('Georgia-BoldItalic.ttf', boldItalicBase64);
    pdf.addFont('Georgia-BoldItalic.ttf', 'ArialUnicode', 'bolditalic', 'Identity-H');
    pdf.setFont('ArialUnicode', 'normal');
  }

  private loadPdfFontBase64(fileName: string): Promise<string> {
    const cached = this.pdfFontBase64.get(fileName);
    if (cached) {
      return Promise.resolve(cached);
    }

    const inFlight = this.pdfFontLoadPromises.get(fileName);
    if (inFlight) {
      return inFlight;
    }

    const request = fetch(`/fonts/${fileName}`)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Failed to load export font: ${fileName}.`);
        }

        const bytes = new Uint8Array(await response.arrayBuffer());
        let binary = '';
        const chunkSize = 0x8000;
        for (let index = 0; index < bytes.length; index += chunkSize) {
          binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
        }
        const base64 = btoa(binary);
        this.pdfFontBase64.set(fileName, base64);
        return base64;
      })
      .finally(() => {
        this.pdfFontLoadPromises.delete(fileName);
      });

    this.pdfFontLoadPromises.set(fileName, request);
    return request;
  }

  private async ensurePdfLogo(): Promise<void> {
    if (this.pdfLogoDataUrl) return;
    try {
      const svgText = await fetch('/renew-logo.svg').then(r => r.text());
      const blob = new Blob([svgText], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      // renew-logo.svg is 395×366 — preserve aspect ratio
      const RENDER_WIDTH = 150;
      const RENDER_HEIGHT = Math.round(RENDER_WIDTH * (366 / 395));
      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.onerror = () => resolve();
        img.src = url;
      });
      const canvas = document.createElement('canvas');
      const scale = 3;
      canvas.width = RENDER_WIDTH * scale;
      canvas.height = RENDER_HEIGHT * scale;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      this.pdfLogoDataUrl = canvas.toDataURL('image/png');
    } catch {
      // Logo is non-critical — PDF will generate without it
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

  private getPdfFailureMessage(error: unknown): string {
    if (this.isPlainErrorPayload(error)) {
      const directMessage = error['message'];
      if (typeof directMessage === 'string' && directMessage.trim()) {
        return this.extractMeaningfulErrorMessage(directMessage);
      }

      const nestedError = error['error'];
      if (this.isPlainErrorPayload(nestedError)) {
        const nestedMessage = nestedError['message'];
        if (typeof nestedMessage === 'string' && nestedMessage.trim()) {
          return this.extractMeaningfulErrorMessage(nestedMessage);
        }
      }
    }

    return 'Some error occurred.';
  }

  private buildAssistantPdfFileName(time: Date): string {
    const stamp = new Date(time).toISOString().slice(0, 19).replace(/[:T]/g, '-');
    return `renew-assistant-response-${stamp}.pdf`;
  }

  private buildConversationPdfFileName(conversation: Conversation): string {
    const stamp = new Date(conversation.createdAt).toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const slug = conversation.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'chat';

    return `renew-chat-${slug}-${stamp}.pdf`;
  }

  private isPlainErrorPayload(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value);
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
      if (this.isPlainErrorPayload(nestedError)) {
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

    if (Date.now() < this.interactionPausedUntil) {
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
    this.interactionPausedUntil = Date.now() + 1500;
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
      },
      onUsageAccepted: () => {
        this.incrementQuotaUsage();
      }
    });
  }

  private loadMyQuota(): void {
    this.quotaApi.getMyQuota().subscribe({
      next: (response) => {
        this.quota.set(this.extractQuotaFromResponse(response.data));
      },
      error: () => {
        this.quota.set(null);
      }
    });
  }

  private incrementQuotaUsage(): void {
    this.quota.update((quota) =>
      quota
        ? {
            ...quota,
            usedCount: quota.usedCount + 1,
            updatedAt: new Date().toISOString()
          }
        : quota
    );
  }

  private extractQuotaFromResponse(data: { quota: ApiQuota | null } | ApiQuota | null): ApiQuota | null {
    if (!data) {
      return null;
    }

    if ('quota' in data) {
      return data.quota;
    }

    return data;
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

    // Streaming auto-follow uses 'auto'; bypass CSS smooth-scroll so token
    // updates snap instantly. Explicit 'smooth' (e.g. scroll-to-latest button)
    // keeps the smooth animation.
    const effectiveBehavior: ScrollBehavior =
      behavior === 'auto' ? ('instant' as ScrollBehavior) : behavior;

    scrollElement.scrollTo({
      top: scrollElement.scrollHeight,
      behavior: effectiveBehavior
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
