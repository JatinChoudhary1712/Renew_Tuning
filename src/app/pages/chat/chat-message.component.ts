import { Component, input, output } from '@angular/core';
import { NgClass, NgIf } from '@angular/common';
import { Copy, LucideAngularModule } from 'lucide-angular';
import { MarkdownRendererComponent } from '../../shared/markdown-renderer.component';
import { Message } from './chat.models';

@Component({
  standalone: true,
  selector: 'app-chat-message',
  imports: [NgIf, NgClass, LucideAngularModule, MarkdownRendererComponent],
  template: `
    <div class="mb-4">
      <div class="flex min-w-0 items-start gap-2" [class.justify-end]="message().role === 'user'">
        <div class="inline-flex h-8 w-8 shrink-0 items-center justify-center" *ngIf="message().role === 'assistant'">
          <img src="renew-favicon.ico" alt="ReNew Global" class="h-4 w-4 object-contain" />
        </div>

        <div
          class="w-full md:w-auto"
          [ngClass]="message().role === 'assistant' ? 'max-w-[calc(100%-2.5rem)] min-w-0' : 'max-w-[80%]'"
        >
          <!-- Assistant bubbles can expand to the full remaining row width, but
               they still need to leave room for the avatar so the row never overflows. -->
          <div
            class="rounded-2xl border px-4 py-2 text-sm leading-6"
            [ngClass]="
              message().role === 'assistant'
                ? 'bg-[var(--surface-strong)] border-[var(--border)] text-[var(--foreground)]'
                : 'bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)]'
            "
          >
            <app-markdown-renderer
              *ngIf="message().role === 'assistant'; else plainUserMessage"
              [content]="message().content"
              (tableInteracted)="contentInteracted.emit()"
            />
            <ng-template #plainUserMessage>{{ message().content }}</ng-template>
          </div>
          <div
            class="mt-2 flex items-center gap-3 px-1 text-xs text-slate-500"
            [class.justify-end]="message().role === 'user'"
          >
            <button
              *ngIf="message().role === 'assistant'"
              type="button"
              class="inline-flex items-center gap-1 text-slate-500 transition-colors hover:text-[var(--primary)]"
              (click)="copyRequested.emit(message())"
            >
              <lucide-icon [img]="copyIcon" [size]="12" />
              {{ copied() ? 'Copied' : 'Copy' }}
            </button>
            <span>{{ formattedTime() }}</span>
          </div>
        </div>

        <div
          class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-xs font-bold text-[var(--primary-foreground)]"
          *ngIf="message().role === 'user'"
        >
          {{ userInitial() }}
        </div>
      </div>
    </div>
  `
})
export class ChatMessageComponent {
  readonly message = input.required<Message>();
  readonly formattedTime = input.required<string>();
  readonly copied = input(false);
  readonly userInitial = input.required<string>();
  readonly copyRequested = output<Message>();
  readonly contentInteracted = output<void>();

  readonly copyIcon = Copy;
}
