import { Component, EventEmitter, HostListener, Input, Output, signal } from '@angular/core';
import { NgClass, NgFor, NgIf, TitleCasePipe } from '@angular/common';
import { DashboardUserRecord } from './dashboard.models';

@Component({
  standalone: true,
  selector: 'app-dashboard-users-table',
  imports: [NgClass, NgFor, NgIf, TitleCasePipe],
  host: {
    class: 'contents'
  },
  template: `
    <div>
      <div class="md:hidden">
        <div *ngIf="!users.length" class="flex flex-col items-center gap-3 px-5 py-16 text-center">
          <div class="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-slate-300">
            <svg viewBox="0 0 24 24" class="h-5 w-5 fill-none stroke-current stroke-[1.8]">
              <circle cx="11" cy="11" r="6" />
              <path d="m20 20-3.2-3.2" />
            </svg>
          </div>
          <p class="text-sm text-slate-400">No users match this search yet.</p>
        </div>

        <div *ngFor="let user of users; trackBy: trackUser" class="border-t border-[var(--border)] px-4 py-4 first:border-t-0">
          <div class="flex items-start justify-between gap-3">
            <div class="flex min-w-0 items-center gap-3">
              <div class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#73BF44] text-xs font-bold text-[var(--foreground)]">
                {{ getInitial(user) }}
              </div>
              <div class="min-w-0">
                <p class="truncate text-sm font-semibold text-slate-800">{{ user.name }}</p>
                <p class="mt-0.5 truncate text-xs text-slate-500">{{ user.email }}</p>
              </div>
            </div>
            <span
              class="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--primary-soft-border)] bg-[var(--primary-soft)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--primary)]"
            >
              {{ user.role | titlecase }}
            </span>
          </div>

          <div class="mt-3 flex items-center justify-between gap-3">
            <div class="space-y-1 text-xs text-slate-400">
              <div>Joined {{ formatJoinedDate(user) }}</div>
              <div class="text-slate-500">
                Quota:
                <span *ngIf="user.quotaLimit !== null && user.quotaLimit !== undefined; else mobileNoQuota" class="font-medium text-slate-700">
                  {{ user.quotaUsedCount || 0 }}/{{ user.quotaLimit }}
                </span>
                <ng-template #mobileNoQuota><span class="italic text-slate-400">Not assigned</span></ng-template>
              </div>
            </div>
            <div class="flex items-center gap-1.5">
              <button
                class="inline-flex items-center rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-95"
                [ngClass]="user.isVerified
                  ? 'cursor-not-allowed border border-[#76ba43]/35 bg-[#76ba43]/10 text-[#006638]'
                  : 'border border-[var(--primary-soft-border)] bg-[var(--primary-soft)] text-[var(--primary)] hover:border-[var(--primary)] hover:bg-[var(--primary-soft-border)]'"
                (click)="verify.emit(user.id)"
                type="button"
                [disabled]="user.isVerified"
              >
                {{ user.isVerified ? '✓ Verified' : 'Verify' }}
              </button>
              <div class="user-action-menu relative">
                <button
                  class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-strong)] text-slate-500 transition-all duration-150 hover:border-[var(--primary-soft-border)] hover:bg-[var(--muted)] hover:text-[var(--primary)] active:scale-95"
                  [class.bg-]="openMenuId() === user.id"
                  (click)="toggleMenu(user.id, $event)"
                  type="button"
                  aria-label="More actions"
                >
                  <svg viewBox="0 0 24 24" class="h-4 w-4 fill-current">
                    <circle cx="12" cy="6" r="1.5" />
                    <circle cx="12" cy="12" r="1.5" />
                    <circle cx="12" cy="18" r="1.5" />
                  </svg>
                </button>
                <div
                  *ngIf="openMenuId() === user.id"
                  class="anim-fade-in absolute right-0 top-full z-30 mt-1.5 w-44 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-strong)] p-1 shadow-[0_12px_32px_rgba(15,23,42,0.16),0_4px_8px_rgba(15,23,42,0.06)]"
                >
                  <button
                    class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-[var(--muted)] hover:text-[var(--primary)]"
                    (click)="handleAction('edit', user.id)"
                    type="button"
                  >
                    <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-none stroke-current stroke-[2]">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                    Edit user
                  </button>
                  <button
                    class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-[var(--muted)] hover:text-[var(--primary)]"
                    (click)="handleAction('quota', user.id)"
                    type="button"
                  >
                    <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-none stroke-current stroke-[2]">
                      <path d="M3 3v18h18" />
                      <path d="m19 9-5 5-4-4-3 3" />
                    </svg>
                    Manage quota
                  </button>
                  <div class="my-1 border-t border-[var(--border)]"></div>
                  <button
                    class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
                    (click)="handleAction('remove', user.id)"
                    type="button"
                  >
                    <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-none stroke-current stroke-[2]">
                      <path d="M9 4.75h6M5.75 7.75h12.5M9.5 10.75v6.5M14.5 10.75v6.5M7.75 7.75l.55 10.16A1.5 1.5 0 0 0 9.8 19.25h4.4a1.5 1.5 0 0 0 1.5-1.34l.55-10.16" />
                    </svg>
                    Remove user
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="hidden overflow-x-auto md:block">
        <table class="min-w-[860px] w-full text-left text-sm">
          <thead class="border-b border-[var(--border)] bg-[var(--surface-muted)]/60 text-[11px] uppercase tracking-[0.06em] text-slate-500">
            <tr>
              <th class="px-5 py-3.5 font-semibold">User</th>
              <th class="px-5 py-3.5 font-semibold">Email</th>
              <th class="px-5 py-3.5 font-semibold">Role</th>
              <th class="px-5 py-3.5 font-semibold">Quota</th>
              <th class="px-5 py-3.5 font-semibold">Joined</th>
              <th class="px-5 py-3.5 font-semibold">Status</th>
              <th class="px-5 py-3.5 text-center font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngIf="!users.length">
              <td colspan="7" class="px-5 py-20 text-center">
                <div class="flex flex-col items-center gap-3">
                  <div class="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-slate-300">
                    <svg viewBox="0 0 24 24" class="h-5 w-5 fill-none stroke-current stroke-[1.8]">
                      <circle cx="11" cy="11" r="6" />
                      <path d="m20 20-3.2-3.2" />
                    </svg>
                  </div>
                  <p class="text-sm text-slate-400">No users match this search yet.</p>
                </div>
              </td>
            </tr>

            <tr
              class="border-t border-[var(--border)] text-slate-700 transition-colors duration-150 hover:bg-[var(--muted)]/40"
              *ngFor="let user of users; trackBy: trackUser"
            >
              <td class="px-5 py-4">
                <div class="flex items-center gap-3">
                  <div class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#73BF44] text-xs font-bold text-[var(--foreground)] shadow-[0_2px_6px_rgba(115,191,68,0.20)]">
                    {{ getInitial(user) }}
                  </div>
                  <div>
                    <p class="font-semibold text-slate-800">{{ user.name }}</p>
                    <p class="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                      <span class="inline-block h-1.5 w-1.5 rounded-full" [ngClass]="user.isApproved ? 'bg-emerald-500' : 'bg-amber-500'"></span>
                      {{ user.isApproved ? 'Approved' : 'Pending approval' }}
                    </p>
                  </div>
                </div>
              </td>

              <td class="px-5 py-4 text-slate-600">{{ user.email }}</td>

              <td class="px-5 py-4">
                <span
                  class="inline-flex items-center gap-1 rounded-full border border-[var(--primary-soft-border)] bg-[var(--primary-soft)] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--primary)]"
                >
                  {{ user.role | titlecase }}
                </span>
              </td>

              <td class="px-5 py-4 text-slate-600">
                <div *ngIf="user.quotaLimit !== null && user.quotaLimit !== undefined; else noQuota" class="space-y-1.5">
                  <div class="font-semibold text-slate-700">{{ user.quotaUsedCount || 0 }}<span class="text-slate-400">/{{ user.quotaLimit }}</span></div>
                  <div class="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                    <div class="h-full rounded-full bg-[var(--primary)] transition-all" [style.width.%]="getQuotaPercent(user)"></div>
                  </div>
                </div>
                <ng-template #noQuota>
                  <span class="italic text-slate-400">Not assigned</span>
                </ng-template>
              </td>

              <td class="px-5 py-4 text-slate-600">{{ formatJoinedDate(user) }}</td>

              <td class="px-5 py-4">
                <button
                  class="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-95"
                  [ngClass]="user.isVerified
                    ? 'cursor-not-allowed border border-[#76ba43]/35 bg-[#76ba43]/10 text-[#006638]'
                    : 'border border-[var(--primary-soft-border)] bg-[var(--primary-soft)] text-[var(--primary)] hover:border-[var(--primary)] hover:bg-[var(--primary-soft-border)]'"
                  (click)="verify.emit(user.id)"
                  type="button"
                  [disabled]="user.isVerified"
                >
                  <svg *ngIf="user.isVerified" viewBox="0 0 24 24" class="h-3 w-3 fill-none stroke-current stroke-[3]">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  {{ user.isVerified ? 'Verified' : 'Verify' }}
                </button>
              </td>

              <td class="px-5 py-4">
                <div class="user-action-menu relative flex items-center justify-center">
                  <button
                    class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-slate-500 transition-all duration-150 hover:border-[var(--primary-soft-border)] hover:bg-[var(--muted)] hover:text-[var(--primary)] active:scale-95"
                    [ngClass]="openMenuId() === user.id ? 'border-[var(--primary-soft-border)] bg-[var(--muted)] text-[var(--primary)]' : ''"
                    (click)="toggleMenu(user.id, $event)"
                    type="button"
                    title="More actions"
                    aria-label="More actions"
                  >
                    <svg viewBox="0 0 24 24" class="h-4 w-4 fill-current">
                      <circle cx="12" cy="6" r="1.5" />
                      <circle cx="12" cy="12" r="1.5" />
                      <circle cx="12" cy="18" r="1.5" />
                    </svg>
                  </button>
                  <div
                    *ngIf="openMenuId() === user.id"
                    class="anim-fade-in absolute right-0 top-full z-30 mt-1.5 w-44 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-strong)] p-1 shadow-[0_12px_32px_rgba(15,23,42,0.16),0_4px_8px_rgba(15,23,42,0.06)]"
                  >
                    <button
                      class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-[var(--muted)] hover:text-[var(--primary)]"
                      (click)="handleAction('edit', user.id)"
                      type="button"
                    >
                      <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-none stroke-current stroke-[2]">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                      Edit user
                    </button>
                    <button
                      class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-[var(--muted)] hover:text-[var(--primary)]"
                      (click)="handleAction('quota', user.id)"
                      type="button"
                    >
                      <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-none stroke-current stroke-[2]">
                        <path d="M3 3v18h18" />
                        <path d="m19 9-5 5-4-4-3 3" />
                      </svg>
                      Manage quota
                    </button>
                    <div class="my-1 border-t border-[var(--border)]"></div>
                    <button
                      class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
                      (click)="handleAction('remove', user.id)"
                      type="button"
                    >
                      <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-none stroke-current stroke-[2]">
                        <path d="M9 4.75h6M5.75 7.75h12.5M9.5 10.75v6.5M14.5 10.75v6.5M7.75 7.75l.55 10.16A1.5 1.5 0 0 0 9.8 19.25h4.4a1.5 1.5 0 0 0 1.5-1.34l.55-10.16" />
                      </svg>
                      Remove user
                    </button>
                  </div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class DashboardUsersTableComponent {
  @Input({ required: true }) users: DashboardUserRecord[] = [];
  @Input({ required: true }) formatJoinedDate!: (user: DashboardUserRecord) => string;

  @Output() readonly edit = new EventEmitter<string>();
  @Output() readonly manageQuota = new EventEmitter<string>();
  @Output() readonly verify = new EventEmitter<string>();
  @Output() readonly remove = new EventEmitter<string>();

  readonly openMenuId = signal<string | null>(null);

  trackUser = (_: number, user: DashboardUserRecord): string => user.id;

  getInitial(user: DashboardUserRecord): string {
    return (user.name || user.email || 'U').trim().charAt(0).toUpperCase();
  }

  getQuotaPercent(user: DashboardUserRecord): number {
    if (!user.quotaLimit || user.quotaLimit <= 0) {
      return 0;
    }
    const used = user.quotaUsedCount ?? 0;
    return Math.min(100, Math.round((used / user.quotaLimit) * 100));
  }

  toggleMenu(userId: string, event: Event): void {
    event.stopPropagation();
    this.openMenuId.update((current) => (current === userId ? null : userId));
  }

  handleAction(action: 'edit' | 'quota' | 'remove', userId: string): void {
    this.openMenuId.set(null);
    switch (action) {
      case 'edit':
        this.edit.emit(userId);
        break;
      case 'quota':
        this.manageQuota.emit(userId);
        break;
      case 'remove':
        this.remove.emit(userId);
        break;
    }
  }

  @HostListener('document:click', ['$event'])
  handleDocumentClick(event: Event): void {
    if (this.openMenuId() === null) {
      return;
    }
    const target = event.target as HTMLElement;
    if (!target.closest('.user-action-menu')) {
      this.openMenuId.set(null);
    }
  }
}
