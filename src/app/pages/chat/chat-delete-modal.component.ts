import { Component, input, output } from '@angular/core';
import { NgIf } from '@angular/common';

@Component({
  standalone: true,
  selector: 'app-chat-delete-modal',
  host: {
    class: 'contents'
  },
  imports: [NgIf],
  template: `
    <div
      class="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-4"
      *ngIf="open()"
      (click)="cancelled.emit()"
    >
      <div
        class="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
        (click)="$event.stopPropagation()"
      >
        <h3 class="text-2xl font-semibold text-slate-900">Delete chat?</h3>
        <p class="mt-3 text-base leading-7 text-slate-600">
          This will permanently delete this conversation and all its messages.
          <br />
          This action cannot be undone.
        </p>

        <div class="mt-5 flex justify-end gap-2">
          <button
            class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            type="button"
            (click)="cancelled.emit()"
          >
            Cancel
          </button>
          <button
            class="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
            type="button"
            (click)="confirmed.emit()"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  `
})
export class ChatDeleteModalComponent {
  readonly open = input.required<boolean>();
  readonly cancelled = output<void>();
  readonly confirmed = output<void>();
}
