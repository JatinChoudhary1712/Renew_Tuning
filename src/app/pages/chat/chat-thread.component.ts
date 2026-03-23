import { Component, ElementRef, ViewChild, input, output } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { MarkdownRendererComponent } from '../../shared/markdown-renderer.component';
import { Conversation, Message } from './chat.models';
import { ChatMessageComponent } from './chat-message.component';

@Component({
  standalone: true,
  selector: 'app-chat-thread',
  host: {
    class: 'contents'
  },
  imports: [NgFor, NgIf, MarkdownRendererComponent, ChatMessageComponent],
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
          *ngFor="let msg of conversation()?.messages"
          [message]="msg"
          [formattedTime]="formatMessageTime()(msg.time)"
          [copied]="copiedMessageId() === msg.id"
          [userInitial]="userInitial()"
          (copyRequested)="copyRequested.emit($event)"
          (contentInteracted)="interactionStarted.emit()"
        />

        <div *ngIf="isStreamingActiveConversation()" class="flex min-w-0 items-start gap-2">
          <div class="inline-flex h-8 w-8 shrink-0 items-center justify-center">
            <img src="renew-favicon.ico" alt="ReNew Global" class="h-4 w-4 object-contain" />
          </div>
          <div
            *ngIf="typingText(); else typingDotsOnly"
            class="w-full min-w-0 max-w-[calc(100%-2.5rem)] rounded-2xl border border-slate-300 bg-white px-4 py-2 text-sm leading-6"
          >
            <app-markdown-renderer
              [content]="typingText()"
              (tableInteracted)="interactionStarted.emit()"
            />
            <div class="mt-2 flex gap-1">
              <span class="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500 [animation-delay:-0.3s]"></span>
              <span class="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500 [animation-delay:-0.15s]"></span>
              <span class="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500"></span>
            </div>
          </div>
          <ng-template #typingDotsOnly>
            <div class="flex items-center gap-1 pt-3">
              <span class="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500 [animation-delay:-0.3s]"></span>
              <span class="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500 [animation-delay:-0.15s]"></span>
              <span class="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500"></span>
            </div>
          </ng-template>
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
  readonly typingText = input.required<string>();
  readonly isStreamingActiveConversation = input.required<boolean>();
  readonly formatMessageTime = input.required<(time: Date) => string>();

  readonly copyRequested = output<Message>();
  readonly scrollChanged = output<void>();
  readonly interactionStarted = output<void>();

  getScrollElement(): HTMLDivElement | undefined {
    return this.scrollContainer?.nativeElement;
  }
}
