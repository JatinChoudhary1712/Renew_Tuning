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
          <div
            class="rounded-2xl border px-4 py-2 text-sm leading-6"
            [ngClass]="
              message().role === 'assistant'
                ? 'bg-white border-[oklch(0.90_0.03_148)] text-[oklch(0.18_0.03_150)]'
                : 'bg-[oklch(0.45_0.14_152)] border-[oklch(0.45_0.14_152)] text-[oklch(0.98_0.005_145)]'
            "
          >
            <app-markdown-renderer *ngIf="message().role === 'assistant'; else plainUserMessage" [content]="message().content" />
            <ng-template #plainUserMessage>{{ message().content }}</ng-template>
          </div>
          <div
            class="mt-2 flex items-center gap-3 px-1 text-xs text-slate-500"
            [class.justify-end]="message().role === 'user'"
          >
            <button
              *ngIf="message().role === 'assistant'"
              type="button"
              class="inline-flex items-center gap-1 text-slate-500 transition-colors hover:text-[oklch(0.45_0.14_152)]"
              (click)="copyRequested.emit(message())"
            >
              <lucide-icon [img]="copyIcon" [size]="12" />
              {{ copied() ? 'Copied' : 'Copy' }}
            </button>
            <span>{{ formattedTime() }}</span>
          </div>
        </div>

        <div
          class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[oklch(0.45_0.14_152)] text-xs font-bold text-[oklch(0.98_0.005_145)]"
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

  readonly copyIcon = Copy;
}
