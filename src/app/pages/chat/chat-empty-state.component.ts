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
    <div class="flex flex-1 flex-col items-center justify-center px-6 py-8 text-center">
      <h2 class="text-3xl font-bold text-slate-800">ReNew Global AI Analyst</h2>
      <p class="mt-3 max-w-xl text-sm text-slate-600">
        Ask about renewable energy finance, SPV models, project returns, and more.
      </p>

      <div class="mt-6 grid w-full max-w-2xl grid-cols-1 gap-3 md:grid-cols-2">
        <button
          type="button"
          class="rounded-xl border border-[oklch(0.90_0.03_148)] bg-[oklch(0.995_0.002_145)] px-3 py-3 text-left text-sm text-slate-800 hover:bg-[oklch(0.94_0.02_148)]"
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
