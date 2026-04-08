import { Component, ElementRef, EventEmitter, HostListener, Input, OnChanges, Output, SimpleChanges, signal } from '@angular/core';
import { NgClass, NgIf } from '@angular/common';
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
  imports: [NgIf, NgClass, FormsModule],
  template: `
    <div class="anim-fade-in fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/40 p-3 backdrop-blur-sm sm:items-center sm:p-4" (click)="cancel.emit()">
      <div class="anim-message-rise my-auto flex max-h-[calc(100vh-1.5rem)] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-strong)] shadow-[0_24px_60px_rgba(15,23,42,0.20)] sm:rounded-3xl" (click)="$event.stopPropagation()">
        <div class="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border)] bg-gradient-to-br from-[var(--primary-soft)] to-transparent px-4 py-4 sm:px-6 sm:py-5">
          <div class="flex items-center gap-3">
            <div class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[var(--primary-soft-border)] bg-[var(--surface-strong)] shadow-[0_2px_8px_rgba(115,191,68,0.12)] sm:h-11 sm:w-11">
              <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-[var(--primary)] stroke-[1.8] sm:h-5 sm:w-5">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
            </div>
            <div class="min-w-0">
              <h2 class="text-base font-bold tracking-tight text-slate-900 sm:text-lg">Edit User</h2>
              <p class="mt-0.5 truncate text-xs text-slate-500">{{ user?.email }}</p>
            </div>
          </div>
          <button
            type="button"
            class="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-strong)] text-slate-500 transition-all duration-150 hover:border-[var(--primary)] hover:text-[var(--primary)] active:scale-95"
            (click)="cancel.emit()"
            aria-label="Close"
          >
            <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[2]">
              <path d="M6 6 18 18M18 6 6 18" />
            </svg>
          </button>
        </div>

        <div class="grid gap-4 overflow-y-auto px-4 py-5 sm:gap-5 sm:px-6 sm:py-6">
          <label class="grid gap-2">
            <span class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
              <svg viewBox="0 0 24 24" class="h-3 w-3 fill-none stroke-current stroke-[2.5]">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              Full name
            </span>
            <input
              class="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-strong)] px-3.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 outline-none transition-all duration-150 hover:border-slate-300 focus:border-[var(--primary-soft-border)] focus:ring-4 focus:ring-[var(--primary-soft)]"
              type="text"
              [(ngModel)]="draftFullName"
              placeholder="Enter full name"
            />
          </label>

          <label class="grid gap-2">
            <span class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
              <svg viewBox="0 0 24 24" class="h-3 w-3 fill-none stroke-current stroke-[2.5]">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="9" cy="9" r="2" />
                <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
              </svg>
              Avatar URL
            </span>
            <input
              class="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-strong)] px-3.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 outline-none transition-all duration-150 hover:border-slate-300 focus:border-[var(--primary-soft-border)] focus:ring-4 focus:ring-[var(--primary-soft)]"
              type="url"
              [(ngModel)]="draftAvatar"
              placeholder="https://example.com/avatar.png"
            />
          </label>

          <div class="grid gap-5 sm:grid-cols-2">
            <div class="grid content-start gap-2">
              <span class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
                <svg viewBox="0 0 24 24" class="h-3 w-3 fill-none stroke-current stroke-[2.5]">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                Role
              </span>
              <div class="role-dropdown relative">
                <button
                  type="button"
                  class="flex h-11 w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-strong)] px-3.5 text-sm font-semibold text-slate-900 outline-none transition-all duration-150 hover:border-slate-300 focus:border-[var(--primary-soft-border)] focus:ring-4 focus:ring-[var(--primary-soft)] disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
                  [ngClass]="roleOpen() ? 'border-[var(--primary-soft-border)] ring-4 ring-[var(--primary-soft)]' : ''"
                  (click)="toggleRoleDropdown()"
                  [disabled]="disableRoleChange"
                >
                  <span class="inline-flex items-center gap-2">
                    <span class="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[var(--primary-soft)]">
                      <svg viewBox="0 0 24 24" class="h-3 w-3 fill-none stroke-[var(--primary)] stroke-[2.5]">
                        <path *ngIf="draftRole === 'User'" d="M16 19a4 4 0 0 0-8 0" />
                        <circle *ngIf="draftRole === 'User'" cx="12" cy="11" r="3.25" />
                        <path *ngIf="draftRole === 'Admin'" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      </svg>
                    </span>
                    {{ draftRole }}
                  </span>
                  <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-slate-400 stroke-[2.2] transition-transform duration-200" [class.rotate-180]="roleOpen()">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
                <div
                  *ngIf="roleOpen()"
                  class="anim-fade-in absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-strong)] p-1 shadow-[0_12px_32px_rgba(15,23,42,0.16),0_4px_8px_rgba(15,23,42,0.06)]"
                >
                  <button
                    type="button"
                    class="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors"
                    [ngClass]="draftRole === 'User' ? 'bg-[var(--primary-soft)] text-[var(--primary)]' : 'text-slate-700 hover:bg-[var(--muted)]'"
                    (click)="selectRole('User')"
                  >
                    <span class="inline-flex items-center gap-2.5">
                      <span class="inline-flex h-6 w-6 items-center justify-center rounded-md" [ngClass]="draftRole === 'User' ? 'bg-[var(--primary)] text-white' : 'bg-[var(--muted)] text-slate-500'">
                        <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-none stroke-current stroke-[2.2]">
                          <path d="M16 19a4 4 0 0 0-8 0" />
                          <circle cx="12" cy="11" r="3.25" />
                        </svg>
                      </span>
                      User
                    </span>
                    <svg *ngIf="draftRole === 'User'" viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[2.5]">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    class="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors"
                    [ngClass]="draftRole === 'Admin' ? 'bg-[var(--primary-soft)] text-[var(--primary)]' : 'text-slate-700 hover:bg-[var(--muted)]'"
                    (click)="selectRole('Admin')"
                  >
                    <span class="inline-flex items-center gap-2.5">
                      <span class="inline-flex h-6 w-6 items-center justify-center rounded-md" [ngClass]="draftRole === 'Admin' ? 'bg-[var(--primary)] text-white' : 'bg-[var(--muted)] text-slate-500'">
                        <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-none stroke-current stroke-[2.2]">
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        </svg>
                      </span>
                      Admin
                    </span>
                    <svg *ngIf="draftRole === 'Admin'" viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[2.5]">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </button>
                </div>
              </div>
              <span
                class="flex items-center gap-1 text-[11px] text-amber-600"
                *ngIf="disableRoleChange"
              >
                <svg viewBox="0 0 24 24" class="h-3 w-3 fill-none stroke-current stroke-[2.5]">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                You can't change your own role.
              </span>
            </div>

            <label class="grid content-start gap-2">
              <span class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
                <svg viewBox="0 0 24 24" class="h-3 w-3 fill-none stroke-current stroke-[2.5]">
                  <path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
                Mode
              </span>
              <div class="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 p-1">
                <button
                  type="button"
                  class="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all duration-150 active:scale-95"
                  [ngClass]="draftMode === 'Free' ? 'bg-[var(--surface-strong)] text-slate-800 shadow-[0_2px_6px_rgba(15,23,42,0.08)]' : 'text-slate-500 hover:text-slate-700'"
                  (click)="draftMode = 'Free'"
                >
                  <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-none stroke-current stroke-[2.2]">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M8 12h8" />
                  </svg>
                  Free
                </button>
                <button
                  type="button"
                  class="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all duration-150 active:scale-95"
                  [ngClass]="draftMode === 'Premium' ? 'bg-[var(--surface-strong)] text-[var(--primary)] shadow-[0_2px_6px_rgba(115,191,68,0.20)]' : 'text-slate-500 hover:text-slate-700'"
                  (click)="draftMode = 'Premium'"
                >
                  <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-none stroke-current stroke-[2.2]">
                    <path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                  </svg>
                  Premium
                </button>
              </div>
            </label>
          </div>
        </div>

        <div class="flex shrink-0 items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--surface-muted)]/40 px-4 py-3 sm:px-6 sm:py-4">
          <span class="hidden text-[11px] font-medium uppercase tracking-wide text-slate-400 sm:inline-flex sm:items-center sm:gap-1.5">
            <svg viewBox="0 0 24 24" class="h-3 w-3 fill-none stroke-current stroke-[2.5]">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            Changes saved instantly
          </span>
          <div class="ml-auto flex items-center gap-2.5">
            <button
              type="button"
              class="group/cancel inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-strong)] px-4 text-sm font-semibold text-slate-600 transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800 active:scale-95"
              (click)="cancel.emit()"
            >
              <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-none stroke-current stroke-[2.5] transition-transform duration-150 group-hover/cancel:rotate-90">
                <path d="M6 6 18 18M18 6 6 18" />
              </svg>
              Cancel
            </button>
            <button
              type="button"
              class="group/save inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-foreground)] shadow-[0_2px_8px_rgba(115,191,68,0.32)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(115,191,68,0.42)] active:translate-y-0 active:scale-95 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
              (click)="submitChanges()"
              [disabled]="saving || !hasChanges()"
            >
              <span *ngIf="saving" class="h-3.5 w-3.5 animate-spin rounded-full border-[2px] border-white/40 border-t-white"></span>
              <svg *ngIf="!saving" viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-none stroke-current stroke-[2.5] transition-transform duration-150 group-hover/save:scale-110">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              {{ saving ? 'Saving...' : 'Save changes' }}
            </button>
          </div>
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
  readonly roleOpen = signal(false);

  toggleRoleDropdown(): void {
    if (this.disableRoleChange) {
      return;
    }
    this.roleOpen.update((value) => !value);
  }

  selectRole(role: 'User' | 'Admin'): void {
    this.draftRole = role;
    this.roleOpen.set(false);
  }

  @HostListener('document:click', ['$event'])
  handleDocumentClick(event: Event): void {
    if (!this.roleOpen()) {
      return;
    }
    const target = event.target as HTMLElement;
    if (!target.closest('.role-dropdown')) {
      this.roleOpen.set(false);
    }
  }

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
