import { Component, input } from '@angular/core';
import { NgClass, NgFor } from '@angular/common';
import { ToastMessage } from './chat.models';

@Component({
  standalone: true,
  selector: 'app-chat-toaster',
  host: {
    class: 'contents'
  },
  imports: [NgFor, NgClass],
  template: `
    <div class="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col items-end gap-2">
      <div
        *ngFor="let toast of toasts()"
        class="w-full max-w-[356px] rounded-md border bg-[var(--surface-strong)] px-4 py-3 text-sm text-[var(--foreground)] shadow-lg shadow-slate-950/5 animate-fade-up"
        [ngClass]="toast.kind === 'success' ? 'border-[var(--border)]' : 'border-red-200'"
      >
        <div class="flex items-center gap-3">
          <span
            class="h-2 w-2 shrink-0 rounded-full"
            [ngClass]="toast.kind === 'success' ? 'bg-emerald-500' : 'bg-red-500'"
          ></span>
          <span class="leading-5">{{ toast.text }}</span>
        </div>
      </div>
    </div>
  `
})
export class ChatToasterComponent {
  readonly toasts = input.required<ToastMessage[]>();
}
