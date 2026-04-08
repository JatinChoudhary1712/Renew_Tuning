import { Component, ElementRef, ViewChild, computed, input, output } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { Conversation, Message, MessageGroup } from './chat.models';
import { ChatMessageComponent } from './chat-message.component';

@Component({
  standalone: true,
  selector: 'app-chat-thread',
  host: {
    class: 'contents'
  },
  imports: [NgFor, NgIf, ChatMessageComponent],
  template: `
    <div
      class="flex-1 overflow-x-hidden overflow-y-auto overscroll-contain bg-[var(--background)] px-6 pt-6 pb-3"
      #scrollContainer
      (scroll)="scrollChanged.emit()"
      (wheel)="interactionStarted.emit()"
      (touchstart)="interactionStarted.emit()"
      (pointerdown)="interactionStarted.emit()"
    >
      <div class="flex min-h-full flex-col">
        <app-chat-message
          *ngFor="let group of conversationGroups(); trackBy: trackGroup"
          [group]="group"
          [formattedTime]="formatGroupTime(group)"
          [copied]="isGroupCopied(group)"
          [userInitial]="userInitial()"
          (copyRequested)="emitCopyForGroup(group)"
          (downloadRequested)="emitDownloadForGroup(group)"
          (toolsRequested)="toolsRequested.emit($event)"
          (contentInteracted)="interactionStarted.emit()"
        />

        <app-chat-message
          *ngFor="let group of visibleStreamingGroups(); trackBy: trackGroup"
          [group]="group"
          [formattedTime]="''"
          [copied]="false"
          [userInitial]="userInitial()"
          [streaming]="true"
          (copyRequested)="copyRequested.emit($event)"
          (downloadRequested)="downloadRequested.emit($event)"
          (toolsRequested)="toolsRequested.emit($event)"
          (contentInteracted)="interactionStarted.emit()"
        />

        <div  *ngIf="showStreamingPlaceholder()" class="mb-4 flex min-w-0 items-center gap-2">
          <div class="inline-flex h-8 w-8 shrink-0 items-center justify-center">
            <img src="renew-favicon.ico" alt="ReNew Global" class="h-4 w-4 object-contain" />
          </div>
          <div class="chat-thinking-dots">
            <span class="chat-thinking-dot"></span>
            <span class="chat-thinking-dot"></span>
            <span class="chat-thinking-dot"></span>
          </div>
        </div>
      </div>
    </div>
  `
})
export class ChatThreadComponent {
  @ViewChild('scrollContainer') private scrollContainer?: ElementRef<HTMLDivElement>;

  readonly conversation = input<Conversation | null>(null);
  readonly userInitial = input.required<string>();
  readonly copiedMessageId = input.required<string | null>();
  readonly streamingMessages = input<Message[]>([]);
  readonly typingText = input.required<string>();
  readonly isStreamingActiveConversation = input.required<boolean>();
  readonly formatMessageTime = input.required<(time: Date) => string>();

  readonly copyRequested = output<Message>();
  readonly downloadRequested = output<MessageGroup>();
  readonly toolsRequested = output<Message[]>();
  readonly scrollChanged = output<void>();
  readonly interactionStarted = output<void>();

  readonly conversationGroups = computed(() =>
    this.buildMessageGroups(this.conversation()?.messages ?? [])
  );

  readonly streamingGroups = computed(() =>
    this.buildMessageGroups(this.streamingMessages())
  );

  readonly hasStreamingAssistantContent = computed(() =>
    this.streamingMessages().some(
      (message) => message.role === 'assistant' && !!message.content.trim()
    )
  );

  readonly hasStreamingVisibleContent = computed(() =>
    this.streamingMessages().some((message) =>
      message.role === 'step_update' ||
      (message.role === 'chart' && !!message.echarts?.length) ||
      message.role === 'table' ||
      (message.role === 'assistant' && !!message.content.trim())
    )
  );

  readonly visibleStreamingGroups = computed(() =>
    this.hasStreamingVisibleContent() ? this.streamingGroups() : []
  );

  readonly showStreamingPlaceholder = computed(() =>
    this.isStreamingActiveConversation() && !this.hasStreamingVisibleContent()
  );
  buildMessageGroups(messages: Message[]): MessageGroup[] {
    const groups: MessageGroup[] = [];

    for (const message of messages) {
      if (message.role === 'user') {
        groups.push({
          kind: 'user',
          messages: [message]
        });
        continue;
      }

      const previous = groups[groups.length - 1];
      if (previous?.kind === 'assistant') {
        previous.messages.push(message);
        continue;
      }

      groups.push({
        kind: 'assistant',
        messages: [message]
      });
    }

    return groups;
  }

  formatGroupTime(group: MessageGroup): string {
    const last = group.messages[group.messages.length - 1];
    return last ? this.formatMessageTime()(last.time) : '';
  }

  isGroupCopied(group: MessageGroup): boolean {
    const assistant = this.getFinalAssistantMessage(group);
    return !!assistant && this.copiedMessageId() === assistant.id;
  }

  emitCopyForGroup(group: MessageGroup): void {
    const assistant = this.getFinalAssistantMessage(group);
    if (assistant) {
      this.copyRequested.emit(assistant);
    }
  }

  emitDownloadForGroup(group: MessageGroup): void {
    const assistant = this.getFinalAssistantMessage(group);
    if (assistant) {
      this.downloadRequested.emit(group);
    }
  }

  trackGroup = (_index: number, group: MessageGroup): string => {
    const first = group.messages[0]?.id ?? 'empty';
    return `${group.kind}:${first}`;
  };

  private getFinalAssistantMessage(group: MessageGroup): Message | undefined {
    for (let index = group.messages.length - 1; index >= 0; index -= 1) {
      if (group.messages[index].role === 'assistant') {
        return group.messages[index];
      }
    }

    return undefined;
  }

  getScrollElement(): HTMLDivElement | undefined {
    return this.scrollContainer?.nativeElement;
  }
}
