import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardUserRecord } from './dashboard.models';

export interface DashboardEditUserPayload {
  fullName?: string;
  avatar?: {
    url: string;
  };
  role?: 'Admin' | 'User';
  mode?: 'Free' | 'Premium';
}

@Component({
  standalone: true,
  selector: 'app-dashboard-edit-user-modal',
  imports: [NgIf, FormsModule],
  template: `
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4" (click)="cancel.emit()">
      <div class="w-full max-w-xl rounded-[28px] border border-[var(--border)] bg-white p-6 shadow-[0_24px_60px_rgba(15,23,42,0.18)]" (click)="$event.stopPropagation()">
        <div class="flex items-start justify-between gap-4">
          <div>
            <h2 class="text-xl font-semibold text-slate-900">Edit User</h2>
            <p class="mt-1 text-sm text-slate-500">{{ user?.email }}</p>
          </div>
          <button
            type="button"
            class="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-slate-500 transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
            (click)="cancel.emit()"
            aria-label="Close"
          >
            <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
              <path d="M6 6 18 18M18 6 6 18" />
            </svg>
          </button>
        </div>

        <div class="mt-6 grid gap-4">
          <label class="grid gap-1.5">
            <span class="text-sm font-medium text-slate-700">Full name</span>
            <input
              class="h-11 rounded-xl border border-[var(--border)] px-3 text-sm text-slate-900 outline-none transition focus:border-[var(--primary)]"
              type="text"
              [(ngModel)]="draftFullName"
              placeholder="Enter full name"
            />
          </label>

          <label class="grid gap-1.5">
            <span class="text-sm font-medium text-slate-700">Avatar URL</span>
            <input
              class="h-11 rounded-xl border border-[var(--border)] px-3 text-sm text-slate-900 outline-none transition focus:border-[var(--primary)]"
              type="url"
              [(ngModel)]="draftAvatar"
              placeholder="https://example.com/avatar.png"
            />
          </label>

          <div class="grid gap-4 sm:grid-cols-2">
            <label class="grid content-start gap-1.5">
              <span class="text-sm font-medium text-slate-700">Role</span>
              <select
                class="h-11 rounded-xl border border-[var(--border)] px-3 text-sm text-slate-900 outline-none transition focus:border-[var(--primary)] disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
                [(ngModel)]="draftRole"
                [disabled]="disableRoleChange"
              >
                <option value="User">User</option>
                <option value="Admin">Admin</option>
              </select>
              <span
                class="min-h-4 text-xs text-slate-400"
                [class.invisible]="!disableRoleChange"
              >
                You can't change your own role.
              </span>
            </label>

            <label class="grid content-start gap-1.5">
              <span class="text-sm font-medium text-slate-700">Mode</span>
              <select
                class="h-11 rounded-xl border border-[var(--border)] px-3 text-sm text-slate-900 outline-none transition focus:border-[var(--primary)]"
                [(ngModel)]="draftMode"
              >
                <option value="Free">Free</option>
                <option value="Premium">Premium</option>
              </select>
              <span class="min-h-4 text-xs invisible">Alignment placeholder</span>
            </label>
          </div>

        </div>

        <div class="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            class="h-11 rounded-xl border border-[var(--border)] px-4 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
            (click)="cancel.emit()"
          >
            Cancel
          </button>
          <button
            type="button"
            class="h-11 rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-foreground)] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
            (click)="submitChanges()"
            [disabled]="saving || !hasChanges()"
          >
            {{ saving ? 'Saving...' : 'Save changes' }}
          </button>
        </div>
      </div>
    </div>
  `
})
export class DashboardEditUserModalComponent implements OnChanges {
  @Input({ required: true }) user!: DashboardUserRecord;
  @Input() saving = false;
  @Input() disableRoleChange = false;

  @Output() readonly save = new EventEmitter<DashboardEditUserPayload>();
  @Output() readonly cancel = new EventEmitter<void>();

  draftFullName = '';
  draftAvatar = '';
  draftRole: 'Admin' | 'User' = 'User';
  draftMode: 'Free' | 'Premium' = 'Free';

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['user']) {
      this.resetDraft();
    }
  }

  hasChanges(): boolean {
    return Object.keys(this.buildPayload()).length > 0;
  }

  submitChanges(): void {
    const payload = this.buildPayload();
    if (!Object.keys(payload).length) {
      return;
    }

    this.save.emit(payload);
  }

  private resetDraft(): void {
    this.draftFullName = this.user?.name ?? '';
    this.draftAvatar = this.user?.avatar ?? '';
    this.draftRole = this.user?.role === 'admin' ? 'Admin' : 'User';
    this.draftMode = this.user?.mode === 'premium' ? 'Premium' : 'Free';
  }

  private buildPayload(): DashboardEditUserPayload {
    const payload: DashboardEditUserPayload = {};
    const nextName = this.draftFullName.trim();
    const nextAvatar = this.draftAvatar.trim();
    const currentRole = this.user.role === 'admin' ? 'Admin' : 'User';
    const currentMode = this.user.mode === 'premium' ? 'Premium' : 'Free';

    if (nextName && nextName !== this.user.name) {
      payload.fullName = nextName;
    }

    if (nextAvatar !== (this.user.avatar ?? '')) {
      payload.avatar = {
        url: nextAvatar
      };
    }

    if (!this.disableRoleChange && this.draftRole !== currentRole) {
      payload.role = this.draftRole;
    }

    if (this.draftMode !== currentMode) {
      payload.mode = this.draftMode;
    }

    return payload;
  }
}
