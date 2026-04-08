import { Component, EventEmitter, Input, Output } from '@angular/core';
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
    <div class="overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--surface-strong)] shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
      <div class="md:hidden">
        <div *ngIf="!users.length" class="px-5 py-12 text-center text-sm text-slate-400">
          No users match this search yet.
        </div>

        <div *ngFor="let user of users; trackBy: trackUser" class="border-t border-slate-100 px-4 py-4 first:border-t-0">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="truncate text-base font-semibold text-slate-800">{{ user.name }}</p>
              <p class="mt-1 truncate text-sm text-slate-500">{{ user.email }}</p>
            </div>
            <span
              class="inline-flex shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--primary)]"
            >
              {{ user.role | titlecase }}
            </span>
          </div>

          <div class="mt-3 flex items-center justify-between gap-3">
            <div class="space-y-1 text-xs text-slate-400">
              <div>Joined {{ formatJoinedDate(user) }}</div>
              <div class="text-slate-500">
                Quota:
                <span *ngIf="user.quotaLimit !== null && user.quotaLimit !== undefined; else mobileNoQuota">
                  {{ user.quotaUsedCount || 0 }}/{{ user.quotaLimit }}
                </span>
                <ng-template #mobileNoQuota>Not assigned</ng-template>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <button
                class="inline-flex items-center rounded-lg px-2.5 py-1.5 text-sm font-medium text-[var(--primary)] transition hover:bg-[var(--primary-soft)]"
                (click)="edit.emit(user.id)"
                type="button"
              >
                Edit
              </button>
              <button
                class="inline-flex items-center rounded-lg px-2.5 py-1.5 text-sm font-medium text-[var(--primary)] transition hover:bg-[var(--primary-soft)]"
                (click)="manageQuota.emit(user.id)"
                type="button"
              >
                Manage Quota
              </button>
              <button
                class="inline-flex items-center rounded-lg px-2.5 py-1.5 text-sm font-medium transition"
                [ngClass]="user.isVerified
                  ? 'cursor-not-allowed border border-[#76ba43]/35 bg-[#76ba43]/10 text-[#006638] opacity-80'
                  : 'bg-[var(--primary-soft)] text-[var(--primary)] hover:bg-[var(--primary-soft-border)]'"
                (click)="verify.emit(user.id)"
                type="button"
                [disabled]="user.isVerified"
              >
                {{ user.isVerified ? 'Verified' : 'Verify' }}
              </button>
              <button
                class="inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                (click)="remove.emit(user.id)"
                type="button"
              >
                <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
                  <path d="M9 4.75h6M5.75 7.75h12.5M9.5 10.75v6.5M14.5 10.75v6.5M7.75 7.75l.55 10.16A1.5 1.5 0 0 0 9.8 19.25h4.4a1.5 1.5 0 0 0 1.5-1.34l.55-10.16" />
                </svg>
                Remove
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="hidden overflow-x-auto md:block">
        <table class="min-w-[860px] w-full text-left text-sm">
          <thead class="bg-[var(--surface-muted)] text-slate-500">
            <tr>
              <th class="px-5 py-3.5 font-semibold">User</th>
              <th class="px-5 py-3.5 font-semibold">Email</th>
              <th class="px-5 py-3.5 font-semibold">Role</th>
              <th class="px-5 py-3.5 font-semibold">Quota</th>
              <th class="px-5 py-3.5 font-semibold">Joined</th>
              <th class="px-5 py-3.5 font-semibold">Verify</th>
              <th class="px-5 py-3.5 text-center font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngIf="!users.length">
              <td colspan="7" class="px-5 py-16 text-center text-sm text-slate-400">
                No users match this search yet.
              </td>
            </tr>

            <tr
              class="border-t border-slate-100 text-slate-700 transition hover:bg-slate-50/60"
              *ngFor="let user of users; trackBy: trackUser"
            >
              <td class="px-5 py-4">
                <div>
                  <p class="font-medium text-slate-800">{{ user.name }}</p>
                  <p class="mt-1 text-xs text-slate-400">
                    {{ user.isApproved ? 'Approved account' : 'Pending approval' }}
                  </p>
                </div>
              </td>

              <td class="px-5 py-4 text-slate-600">{{ user.email }}</td>

              <td class="px-5 py-4">
                <span
                  class="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-medium text-[var(--primary)]"
                >
                  {{ user.role | titlecase }}
                </span>
              </td>

              <td class="px-5 py-4 text-slate-600">
                <div *ngIf="user.quotaLimit !== null && user.quotaLimit !== undefined; else noQuota" class="space-y-1">
                  <div class="font-medium text-slate-700">{{ user.quotaUsedCount || 0 }}/{{ user.quotaLimit }}</div>
                  <div class="text-xs text-slate-400">{{ user.quotaIsActive === false ? 'Inactive quota' : 'Active quota' }}</div>
                </div>
                <ng-template #noQuota>
                  <span class="text-slate-400">Not assigned</span>
                </ng-template>
              </td>

              <td class="px-5 py-4 text-slate-600">{{ formatJoinedDate(user) }}</td>

              <td class="px-5 py-4">
                <button
                  class="inline-flex items-center rounded-lg px-3 py-1.5 text-sm font-medium transition"
                  [ngClass]="user.isVerified
                    ? 'cursor-not-allowed border border-[#76ba43]/35 bg-[#76ba43]/10 text-[#006638] opacity-80'
                    : 'bg-[var(--primary-soft)] text-[var(--primary)] hover:bg-[var(--primary-soft-border)]'"
                  (click)="verify.emit(user.id)"
                  type="button"
                  [disabled]="user.isVerified"
                >
                  {{ user.isVerified ? 'Verified' : 'Verify' }}
                </button>
              </td>

              <td class="px-5 py-4">
                <div class="flex items-center gap-2">
                  <button
                    class="inline-flex items-center rounded-lg px-2.5 py-1.5 text-sm font-medium text-[var(--primary)] transition hover:bg-[var(--primary-soft)]"
                    (click)="edit.emit(user.id)"
                    type="button"
                  >
                    Edit
                  </button>
                  <button
                    class="inline-flex items-center rounded-lg px-2.5 py-1.5 text-sm font-medium text-[var(--primary)] transition hover:bg-[var(--primary-soft)]"
                    (click)="manageQuota.emit(user.id)"
                    type="button"
                  >
                    Manage Quota
                  </button>
                  <button
                    class="inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                    (click)="remove.emit(user.id)"
                    type="button"
                  >
                    <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
                      <path d="M9 4.75h6M5.75 7.75h12.5M9.5 10.75v6.5M14.5 10.75v6.5M7.75 7.75l.55 10.16A1.5 1.5 0 0 0 9.8 19.25h4.4a1.5 1.5 0 0 0 1.5-1.34l.55-10.16" />
                    </svg>
                    Remove
                  </button>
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

  trackUser = (_: number, user: DashboardUserRecord): string => user.id;
}
