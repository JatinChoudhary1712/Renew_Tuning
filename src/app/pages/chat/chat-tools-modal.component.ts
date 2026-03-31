import { Component, input, output } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { LucideAngularModule, Wrench, X } from 'lucide-angular';
import { Message } from './chat.models';

@Component({
  standalone: true,
  selector: 'app-chat-tools-modal',
  host: {
    class: 'contents'
  },
  imports: [NgIf, NgFor, LucideAngularModule],
  template: `
    <div
      class="absolute inset-0 z-40 flex items-center justify-center bg-black/45 p-4"
      *ngIf="open()"
      (click)="closed.emit()"
    >
      <div
        class="w-full max-w-3xl rounded-3xl border border-[var(--border)] bg-[var(--surface-strong)] shadow-2xl"
        (click)="$event.stopPropagation()"
      >
        <div class="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <h3 class="text-xl font-semibold text-[var(--foreground)]">Tools</h3>
          <button
            class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-white text-[var(--foreground)] hover:bg-[var(--muted)]"
            type="button"
            aria-label="Close tools modal"
            (click)="closed.emit()"
          >
            <lucide-icon [img]="closeIcon" [size]="18" />
          </button>
        </div>

        <div class="max-h-[70vh] overflow-y-auto p-5">
          <div *ngIf="!tools().length" class="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-6 text-sm text-[var(--muted-foreground)]">
            No tools available for this response.
          </div>

          <div *ngFor="let tool of tools(); trackBy: trackTool" class="mb-4 last:mb-0">
            <div class="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
              <div class="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3">
                <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]">
                  <lucide-icon [img]="wrenchIcon" [size]="16" />
                </span>
                <div class="min-w-0">
                  <div class="truncate text-[15px] font-semibold leading-5 text-[var(--foreground)]">{{ tool.name || 'Tool call' }}</div>
                </div>
              </div>
              <pre class="overflow-x-auto whitespace-pre-wrap break-words px-4 py-4 font-[inherit] text-[14px] leading-7 text-[var(--foreground)]">{{ tool.content }}</pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class ChatToolsModalComponent {
  readonly open = input.required<boolean>();
  readonly tools = input<Message[]>([]);
  readonly closed = output<void>();

  readonly wrenchIcon = Wrench;
  readonly closeIcon = X;

  trackTool = (_index: number, tool: Message): string => tool.id;
}
