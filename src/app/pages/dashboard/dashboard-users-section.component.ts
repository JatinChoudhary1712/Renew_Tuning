import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardUsersTableComponent } from './dashboard-users-table.component';
import { DashboardUserRecord } from './dashboard.models';

@Component({
  standalone: true,
  selector: 'app-dashboard-users-section',
  imports: [NgFor, NgIf, FormsModule, DashboardUsersTableComponent],
  host: {
    class: 'contents'
  },
  template: `
    <div class="mx-auto max-w-7xl">
      <div class="anim-fade-in mb-5 flex flex-col gap-4 sm:mb-6 sm:gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div class="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--primary-soft-border)] bg-[var(--primary-soft)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--primary)] sm:gap-2 sm:px-3 sm:text-[11px]">
            <svg viewBox="0 0 24 24" class="h-3 w-3 fill-none stroke-current stroke-[2.5]">
              <path d="M16 19a4 4 0 0 0-8 0" />
              <circle cx="12" cy="11" r="3.25" />
            </svg>
            User Management
          </div>
          <h1 class="text-2xl font-bold leading-tight tracking-tight text-slate-900 sm:text-[32px]">Manage Users</h1>
          <p class="mt-1.5 text-xs text-slate-500 sm:text-sm">View, edit, and manage all registered users on the platform</p>
        </div>

        <div class="flex flex-row gap-2 sm:gap-3 lg:w-auto lg:items-center">
          <label class="group flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-strong)] px-3 text-sm text-slate-500 shadow-[0_2px_8px_rgba(15,23,42,0.04)] transition-all duration-200 focus-within:border-[var(--primary-soft-border)] focus-within:shadow-[0_4px_14px_rgba(115,191,68,0.10),0_0_0_4px_var(--primary-soft)] sm:h-12 sm:gap-3 sm:px-4 lg:min-w-[340px] lg:flex-none">
            <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[2] transition-colors group-focus-within:text-[var(--primary)]">
              <circle cx="11" cy="11" r="6" />
              <path d="m20 20-3.2-3.2" />
            </svg>
            <input
              class="w-full border-0 bg-transparent p-0 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              type="text"
              placeholder="Search by name, email, or role..."
              [ngModel]="searchTerm"
              (ngModelChange)="searchTermChange.emit($event)"
            />
          </label>

          <button
            class="group/export inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-3 text-sm font-semibold text-[var(--primary-foreground)] shadow-[0_2px_8px_rgba(115,191,68,0.32)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(115,191,68,0.4)] active:translate-y-0 active:scale-[0.98] sm:h-12 sm:px-4 lg:px-4"
            (click)="export.emit()"
            type="button"
            title="Export users as CSV"
            aria-label="Export users"
          >
            <span class="relative inline-flex h-5 w-5 items-center justify-center">
              <svg viewBox="0 0 24 24" class="h-5 w-5 fill-none stroke-current stroke-[1.8]">
                <path d="M14 3v4a1 1 0 0 0 1 1h4" />
                <path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2Z" />
              </svg>
              <svg viewBox="0 0 24 24" class="absolute -bottom-0.5 -right-0.5 h-3 w-3 fill-[var(--primary)] stroke-current stroke-[2.5] transition-transform duration-200 group-hover/export:-translate-y-0.5">
                <circle cx="12" cy="12" r="11" class="fill-[var(--primary)]" />
                <path d="M12 17V7" />
                <path d="m7 12 5-5 5 5" />
              </svg>
            </span>
            <span class="hidden sm:inline">Export</span>
          </button>
        </div>
      </div>

      <div class="anim-fade-in relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-strong)] shadow-[0_4px_18px_rgba(15,23,42,0.04),0_1px_3px_rgba(15,23,42,0.03)]">
        <app-dashboard-users-table
          [users]="users"
          [formatJoinedDate]="formatJoinedDate"
          (edit)="edit.emit($event)"
          (manageQuota)="manageQuota.emit($event)"
          (verify)="verify.emit($event)"
          (remove)="remove.emit($event)"
        />
        <div *ngIf="loading" class="pointer-events-none absolute inset-0 flex items-start justify-center bg-[var(--surface-strong)]/40 backdrop-blur-[1px]">
          <div class="mt-4 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-strong)] px-3 py-1.5 text-xs font-medium text-slate-600 shadow-[0_4px_14px_rgba(15,23,42,0.08)]">
            <span class="h-3 w-3 animate-spin rounded-full border-[2px] border-[var(--primary-soft)] border-t-[var(--primary)]"></span>
            Updating...
          </div>
        </div>
      </div>

      <div class="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-strong)] px-3 py-2.5 text-sm text-slate-600 shadow-[0_2px_8px_rgba(15,23,42,0.04)] sm:px-4 sm:py-3">
        <div class="order-1 whitespace-nowrap text-xs text-slate-500 sm:text-[13px]">
          <span class="font-semibold text-slate-700">{{ rangeStart }}-{{ rangeEnd }}</span>
          <span class="mx-1 text-slate-400">of</span>
          <span class="font-semibold text-slate-700">{{ totalItems }}</span>
          users
        </div>

        <div class="order-3 flex flex-1 items-center justify-end gap-3 sm:order-2 sm:flex-none sm:gap-4">
          <label class="hidden items-center gap-2 whitespace-nowrap text-xs text-slate-500 sm:flex sm:text-[13px]">
            <span>Rows</span>
            <span class="relative inline-flex">
              <select
                class="h-8 min-w-[56px] cursor-pointer appearance-none rounded-lg border border-[var(--border)] bg-[var(--surface-strong)] pl-2.5 pr-7 text-xs font-semibold text-slate-700 transition-colors hover:border-[var(--primary-soft-border)] focus:border-[var(--primary-soft-border)] focus:outline-none focus:ring-2 focus:ring-[var(--primary-soft)]"
                [value]="pageSize"
                (change)="pageSizeChange.emit(parsePageSize($any($event.target).value))"
              >
                <option *ngFor="let option of pageSizeOptions" [value]="option" [selected]="option === pageSize">{{ option }}</option>
              </select>
              <svg viewBox="0 0 24 24" class="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 fill-none stroke-slate-400 stroke-[2]">
                <path d="m7 10 5 5 5-5" />
              </svg>
            </span>
          </label>
        </div>

        <div class="order-2 flex items-center gap-2 sm:order-3 sm:gap-3">
          <span class="whitespace-nowrap text-xs text-slate-500 sm:text-[13px]">
            Page <span class="font-semibold text-slate-700">{{ currentPage }}</span>
            <span class="mx-0.5 text-slate-400">/</span>
            <span class="text-slate-600">{{ totalPages }}</span>
          </span>
          <div class="flex items-center gap-1">
            <button
              class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-strong)] text-slate-500 transition-all duration-150 hover:border-[var(--primary-soft-border)] hover:bg-[var(--muted)] hover:text-[var(--primary)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-[var(--border)] disabled:hover:bg-[var(--surface-strong)] disabled:hover:text-slate-500"
              type="button"
              (click)="previousPage.emit()"
              [disabled]="currentPage <= 1"
              aria-label="Previous page"
            >
              <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[2.2]">
                <path d="m15 6-6 6 6 6" />
              </svg>
            </button>
            <button
              class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-strong)] text-slate-500 transition-all duration-150 hover:border-[var(--primary-soft-border)] hover:bg-[var(--muted)] hover:text-[var(--primary)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-[var(--border)] disabled:hover:bg-[var(--surface-strong)] disabled:hover:text-slate-500"
              type="button"
              (click)="nextPage.emit()"
              [disabled]="currentPage >= totalPages"
              aria-label="Next page"
            >
              <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[2.2]">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class DashboardUsersSectionComponent {
  @Input({ required: true }) users: DashboardUserRecord[] = [];
  @Input({ required: true }) searchTerm = '';
  @Input() loading = false;
  @Input({ required: true }) formatJoinedDate!: (user: DashboardUserRecord) => string;
  @Input({ required: true }) currentPage = 1;
  @Input({ required: true }) totalPages = 1;
  @Input({ required: true }) totalItems = 0;
  @Input({ required: true }) rangeStart = 0;
  @Input({ required: true }) rangeEnd = 0;
  @Input({ required: true }) pageSize = 10;

  @Output() readonly searchTermChange = new EventEmitter<string>();
  @Output() readonly export = new EventEmitter<void>();
  @Output() readonly edit = new EventEmitter<string>();
  @Output() readonly manageQuota = new EventEmitter<string>();
  @Output() readonly verify = new EventEmitter<string>();
  @Output() readonly remove = new EventEmitter<string>();
  @Output() readonly previousPage = new EventEmitter<void>();
  @Output() readonly nextPage = new EventEmitter<void>();
  @Output() readonly pageSizeChange = new EventEmitter<number>();

  readonly pageSizeOptions = [10, 20, 50];

  parsePageSize(value: string | number | null): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 10;
  }
}
