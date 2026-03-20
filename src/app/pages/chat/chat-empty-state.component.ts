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
    <div class="flex min-h-0 flex-1 flex-col items-center justify-start overflow-y-auto px-4 py-5 text-center sm:justify-center sm:px-6 sm:py-8">
      <h2 class="text-2xl font-bold leading-tight text-slate-800 sm:text-3xl">ReNew Global AI Analyst</h2>
      <p class="mt-2 max-w-xl text-sm text-slate-600 sm:mt-3">
        Ask about renewable energy finance, SPV models, project returns, and more.
      </p>

      <div class="mt-4 grid w-full max-w-2xl grid-cols-1 gap-3 pb-2 md:mt-6 md:grid-cols-2">
        <button
          type="button"
          class="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-left text-sm text-slate-800 hover:bg-[var(--muted)]"
          *ngFor="let suggestion of suggestions()"
          (click)="suggestionSelected.emit(suggestion)"
        >
          {{ suggestion }}
        </button>
      </div>
    </div>
  `
})
export class ChatEmptyStateComponent {
  readonly suggestions = input.required<string[]>();
  readonly suggestionSelected = output<string>();
}
