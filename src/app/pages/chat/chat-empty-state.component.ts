import { Component, input, output } from '@angular/core';
import { NgFor } from '@angular/common';

@Component({
  standalone: true,
  selector: 'app-chat-empty-state',
  host: {
    class: 'contents'
  },
  imports: [NgFor],
  template: `
    <div class="flex min-h-0 flex-1 flex-col items-center justify-start overflow-y-auto px-4 py-8 text-center sm:justify-center sm:px-6 sm:py-12">
      <div class="anim-message-rise flex flex-col items-center">
        <div class="mb-5 inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--primary-soft-border)] bg-gradient-to-br from-[var(--primary-soft)] to-[var(--surface-strong)] shadow-[0_8px_24px_rgba(115,191,68,0.12)]">
          <img src="/renew-logo.svg" alt="ReNew" class="h-8 w-8 object-contain" />
        </div>
        <h2 class="text-2xl font-bold leading-tight tracking-tight text-slate-800 sm:text-[32px]">Tuning Research's Deep Research Intelligence System</h2>
        <p class="mt-3 max-w-xl text-[15px] leading-relaxed text-slate-600">
          Ask about renewable energy finance, SPV models, project returns, and more.
        </p>
      </div>

      <div class="mt-8 grid w-full max-w-2xl grid-cols-1 gap-3 pb-2 sm:mt-10 md:grid-cols-2">
        <button
          type="button"
          class="anim-message-rise group flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-strong)] px-4 py-3.5 text-left text-sm leading-5 text-slate-700 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary-soft-border)] hover:bg-[var(--surface)] hover:text-slate-900 hover:shadow-[0_8px_22px_rgba(15,23,42,0.08)]"
          [style.animation-delay.ms]="100 + i * 60"
          *ngFor="let suggestion of suggestions(); let i = index"
          (click)="suggestionSelected.emit(suggestion)"
        >
          <span class="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] transition-colors group-hover:bg-[var(--primary)] group-hover:text-white">
            <svg viewBox="0 0 24 24" class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M5 12h14" />
              <path d="m12 5 7 7-7 7" />
            </svg>
          </span>
          <span class="flex-1">{{ suggestion }}</span>
        </button>
      </div>
    </div>
  `
})
export class ChatEmptyStateComponent {
  readonly suggestions = input.required<string[]>();
  readonly suggestionSelected = output<string>();
}
