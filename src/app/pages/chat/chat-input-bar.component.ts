import { Component, ElementRef, ViewChild, input, output } from '@angular/core';
import { NgIf } from '@angular/common';
import { Download, LucideAngularModule, SendHorizontal, Square } from 'lucide-angular';

@Component({
  standalone: true,
  selector: 'app-chat-input-bar',
  host: {
    class: 'contents'
  },
  imports: [NgIf, LucideAngularModule],
  template: `
    <div class="relative border-t border-[var(--border)] bg-[var(--background)] px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <button
        *ngIf="showScrollToBottom()"
        type="button"
        class="absolute -top-5 right-6 inline-flex h-10 w-10 animate-[scroll-pill-in_180ms_ease-out] items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-strong)] text-[var(--primary)] shadow-md transition hover:-translate-y-0.5 hover:bg-[var(--muted)]"
        (click)="scrollToLatestClicked.emit()"
        aria-label="Scroll to latest message"
      >
        <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 5v14" />
          <path d="m19 12-7 7-7-7" />
        </svg>
      </button>

      <div class="mx-auto max-w-3xl" *ngIf="restrictionMessage()">
        <div class="mb-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {{ restrictionMessage() }}
        </div>
      </div>

      <div class="mx-auto flex w-full min-w-0 max-w-3xl items-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-2 py-2 shadow-sm sm:gap-2">
        <button
          type="button"
          class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-white/70 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-40 sm:h-10 sm:w-10"
          aria-label="Download chat as PDF"
          title="Download chat"
          [disabled]="!canDownload()"
          (click)="downloadClicked.emit()"
        >
          <lucide-icon [img]="downloadIcon" [size]="16" />
        </button>

        <textarea
          #composer
          class="h-10 min-h-10 min-w-0 max-h-[30vh] flex-1 resize-none overflow-x-hidden overflow-y-hidden border-0 bg-transparent px-1 py-2 text-[15px] leading-6 text-slate-800 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed disabled:text-slate-400"
          [value]="draftMessage()"
          (input)="draftChanged.emit($any($event.target).value); textareaInput.emit($event)"
          (keydown)="keydownTriggered.emit($event)"
          rows="1"
          [disabled]="!canSend()"
          [placeholder]="placeholder()"
        ></textarea>

        <!-- Keep the action button fixed-size so the textarea always knows how
             much width it is allowed to grow into on smaller screens. -->
        <button
          class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 sm:h-10 sm:w-10"
          type="button"
          *ngIf="!streaming()"
          [disabled]="!draftMessage().trim() || !canSend()"
          (click)="sendClicked.emit()"
        >
          <lucide-icon [img]="sendHorizontalIcon" [size]="16" />
        </button>
        <button
          class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white transition hover:bg-red-700 sm:h-10 sm:w-10"
          type="button"
          *ngIf="streaming()"
          (click)="abortClicked.emit()"
        >
          <lucide-icon [img]="squareIcon" [size]="14" />
        </button>
      </div>
    </div>
  `
})
export class ChatInputBarComponent {
  @ViewChild('composer') private composer?: ElementRef<HTMLTextAreaElement>;

  readonly showScrollToBottom = input.required<boolean>();
  readonly restrictionMessage = input.required<string>();
  readonly canSend = input.required<boolean>();
  readonly canDownload = input.required<boolean>();
  readonly draftMessage = input.required<string>();
  readonly streaming = input.required<boolean>();
  readonly placeholder = input('Ask about energy investments, EBITDA, cashflows...');

  readonly scrollToLatestClicked = output<void>();
  readonly draftChanged = output<string>();
  readonly textareaInput = output<Event>();
  readonly keydownTriggered = output<KeyboardEvent>();
  readonly sendClicked = output<void>();
  readonly abortClicked = output<void>();
  readonly downloadClicked = output<void>();

  readonly downloadIcon = Download;
  readonly sendHorizontalIcon = SendHorizontal;
  readonly squareIcon = Square;

  getComposerElement(): HTMLTextAreaElement | undefined {
    return this.composer?.nativeElement;
  }
}
