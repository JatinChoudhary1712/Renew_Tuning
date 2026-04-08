import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardUsersTableComponent } from './dashboard-users-table.component';
import { DashboardUserRecord } from './dashboard.models';

@Component({
  standalone: true,
  selector: 'app-dashboard-users-section',
  imports: [NgFor, FormsModule, DashboardUsersTableComponent],
  host: {
    class: 'contents'
  },
  template: `
    <div class="mx-auto max-w-7xl">
      <div class="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 class="text-[31px] font-semibold tracking-tight text-slate-900">Manage Users</h1>
          <p class="mt-1 text-[15px] text-slate-500">View and manage all registered users</p>
        </div>

        <div class="flex flex-col gap-3 lg:w-auto lg:flex-row lg:items-center">
          <label class="flex h-11 w-full min-w-0 items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-strong)] px-4 text-sm text-slate-500 shadow-sm shadow-slate-100/80 sm:h-12 lg:min-w-[350px]">
            <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[2]">
              <circle cx="11" cy="11" r="6" />
              <path d="m20 20-3.2-3.2" />
            </svg>
            <input
              class="w-full border-0 bg-transparent p-0 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              type="text"
              placeholder="Search all users"
              [ngModel]="searchTerm"
              (ngModelChange)="searchTermChange.emit($event)"
            />
          </label>

          <div class="flex w-full gap-3 lg:w-auto">
            <button
              class="h-11 w-full rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-foreground)] shadow-sm transition hover:brightness-95 sm:h-12 lg:w-auto lg:px-6"
              (click)="export.emit()"
              type="button"
            >
              Export CSV
            </button>
          </div>
        </div>
      </div>

      <app-dashboard-users-table
        [users]="users"
        [formatJoinedDate]="formatJoinedDate"
        (edit)="edit.emit($event)"
        (manageQuota)="manageQuota.emit($event)"
        (verify)="verify.emit($event)"
        (remove)="remove.emit($event)"
      />

      <div class="mt-4 flex flex-col gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface-strong)] px-4 py-3 text-sm text-slate-600 shadow-[0_10px_30px_rgba(15,23,42,0.04)] lg:flex-row lg:items-center lg:justify-between">
        <div class="text-sm text-slate-500">
          Showing {{ rangeStart }}-{{ rangeEnd }} of {{ totalItems }} users
        </div>

        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:justify-end">
          <label class="flex items-center gap-2 text-sm text-slate-500">
            <span>Rows per page</span>
            <span class="relative inline-flex">
              <select
                class="h-9 min-w-[72px] appearance-none rounded-full border border-[var(--border)] bg-[var(--surface-strong)] pl-3 pr-9 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[var(--primary-soft-border)]"
                [value]="pageSize"
                (change)="pageSizeChange.emit(parsePageSize($any($event.target).value))"
              >
                <option *ngFor="let option of pageSizeOptions" [value]="option" [selected]="option === pageSize">{{ option }}</option>
              </select>
              <svg viewBox="0 0 24 24" class="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 fill-none stroke-slate-400 stroke-[1.8]">
                <path d="m7 10 5 5 5-5" />
              </svg>
            </span>
          </label>

          <div class="flex items-center justify-between gap-3 sm:justify-start">
            <span class="text-sm text-slate-500">Page {{ currentPage }} of {{ totalPages }}</span>
            <div class="flex items-center gap-2">
              <button
                class="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-strong)] text-slate-500 transition hover:bg-[var(--muted)] disabled:cursor-not-allowed disabled:opacity-40"
                type="button"
                (click)="previousPage.emit()"
                [disabled]="currentPage <= 1"
                aria-label="Previous page"
              >
                <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
                  <path d="m15 6-6 6 6 6" />
                </svg>
              </button>
              <button
                class="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-strong)] text-slate-500 transition hover:bg-[var(--muted)] disabled:cursor-not-allowed disabled:opacity-40"
                type="button"
                (click)="nextPage.emit()"
                [disabled]="currentPage >= totalPages"
                aria-label="Next page"
              >
                <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
                  <path d="m9 6 6 6-6 6" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class DashboardUsersSectionComponent {
  @Input({ required: true }) users: DashboardUserRecord[] = [];
  @Input({ required: true }) searchTerm = '';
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
