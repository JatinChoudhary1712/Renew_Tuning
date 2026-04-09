import { Component, ElementRef, HostListener, ViewChild, computed, input, output, signal } from '@angular/core';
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
    <div class="relative bg-gradient-to-t from-[var(--background)] via-[var(--background)] to-transparent px-2.5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4 sm:pt-4 sm:pb-[max(1rem,env(safe-area-inset-bottom))]">
      <button
        *ngIf="showScrollToBottom()"
        type="button"
        class="absolute -top-6 left-1/2 inline-flex h-10 w-10 -translate-x-1/2 animate-[scroll-pill-in_220ms_cubic-bezier(0.16,1,0.3,1)] items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-strong)] text-[var(--primary)] shadow-[0_8px_24px_rgba(15,23,42,0.10)] transition-all duration-200 hover:-translate-y-1 hover:-translate-x-1/2 hover:shadow-[0_12px_28px_rgba(15,23,42,0.14)] active:scale-95"
        (click)="scrollToLatestClicked.emit()"
        aria-label="Scroll to latest message"
      >
        <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 5v14" />
          <path d="m19 12-7 7-7-7" />
        </svg>
      </button>

      <div class="mx-auto max-w-4xl" *ngIf="restrictionMessage()">
        <div class="mb-3 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-5 text-amber-800 shadow-[0_1px_2px_rgba(217,119,6,0.06)]">
          <svg viewBox="0 0 24 24" class="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
          </svg>
          <span>{{ restrictionMessage() }}</span>
        </div>
      </div>

      <div class="composer-shell mx-auto flex w-full min-w-0 max-w-4xl items-end gap-1.5 rounded-[22px] border border-[var(--border)] bg-[var(--surface-strong)] px-2.5 py-2 shadow-[0_4px_18px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] transition-all duration-200 focus-within:border-[var(--primary-soft-border)] focus-within:shadow-[0_8px_24px_rgba(15,23,42,0.08),0_0_0_4px_var(--primary-soft)] sm:gap-2 sm:px-3">
        <button
          type="button"
          class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-all duration-150 hover:bg-[var(--muted)] hover:text-[var(--primary)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-500 sm:h-10 sm:w-10"
          aria-label="Download chat as PDF"
          title="Download chat"
          [disabled]="!canDownload()"
          (click)="downloadClicked.emit()"
        >
          <lucide-icon [img]="downloadIcon" [size]="17" />
        </button>

        <textarea
          #composer
          class="min-h-[40px] min-w-0 max-h-[30vh] flex-1 resize-none overflow-x-hidden overflow-y-auto border-0 bg-transparent px-1 py-2.5 text-[15px] leading-6 text-slate-800 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed disabled:text-slate-400"
          [value]="draftMessage()"
          (input)="draftChanged.emit($any($event.target).value); textareaInput.emit($event)"
          (keydown)="keydownTriggered.emit($event)"
          rows="1"
          [disabled]="!canSend()"
          [placeholder]="effectivePlaceholder()"
        ></textarea>

        <!-- Keep the action button fixed-size so the textarea always knows how
             much width it is allowed to grow into on smaller screens. -->
        <button
          class="group/send inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] shadow-[0_2px_8px_rgba(115,191,68,0.32)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(115,191,68,0.4)] active:translate-y-0 active:scale-95 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none sm:h-10 sm:w-10"
          type="button"
          *ngIf="!streaming()"
          [disabled]="!draftMessage().trim() || !canSend()"
          (click)="sendClicked.emit()"
        >
          <lucide-icon [img]="sendHorizontalIcon" [size]="17" class="transition-transform duration-150 group-hover/send:translate-x-0.5" />
        </button>
        <button
          class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white shadow-[0_2px_8px_rgba(220,38,38,0.32)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-red-700 hover:shadow-[0_4px_12px_rgba(220,38,38,0.4)] active:translate-y-0 active:scale-95 sm:h-10 sm:w-10"
          type="button"
          *ngIf="streaming()"
          (click)="abortClicked.emit()"
          aria-label="Stop generating"
        >
          <lucide-icon [img]="squareIcon" [size]="14" />
        </button>
      </div>

      <div class="mx-auto mt-1.5 flex max-w-4xl items-center justify-between gap-2 px-1 sm:mt-2">
        <div class="hidden text-[11px] leading-tight text-slate-400 sm:block">
          <kbd class="rounded border border-[var(--border)] bg-[var(--surface-muted)] px-1 py-0.5 font-mono text-[10px] text-slate-500">Enter</kbd> to send · <kbd class="rounded border border-[var(--border)] bg-[var(--surface-muted)] px-1 py-0.5 font-mono text-[10px] text-slate-500">Shift+Enter</kbd> new line
        </div>
        <div class="ml-auto inline-flex items-center gap-1.5 rounded-full border border-[var(--primary-soft-border)] bg-[var(--primary-soft)] px-2.5 py-1 text-[10px] font-semibold tabular-nums tracking-wide text-[var(--primary)] sm:text-[11px]">
          <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--primary)]"></span>
          {{ usageLabel() || 'Loading...' }}
        </div>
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
  readonly usageLabel = input<string>('');
  readonly mobilePlaceholder = input('Ask anything...');
  private readonly viewportWidth = signal(typeof window !== 'undefined' ? window.innerWidth : 1024);
  readonly effectivePlaceholder = computed(() =>
    this.viewportWidth() < 640 ? this.mobilePlaceholder() : this.placeholder()
  );

  @HostListener('window:resize')
  onWindowResize(): void {
    this.viewportWidth.set(window.innerWidth);
  }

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
