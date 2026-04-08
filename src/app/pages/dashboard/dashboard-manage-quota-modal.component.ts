import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { NgClass, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardUserRecord } from './dashboard.models';

export interface DashboardQuotaPayload {
  limit: number;
  note?: string;
}

@Component({
  standalone: true,
  selector: 'app-dashboard-manage-quota-modal',
  imports: [NgIf, NgClass, FormsModule],
  template: `
    <div class="anim-fade-in fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/40 p-3 backdrop-blur-sm sm:items-center sm:p-4" (click)="cancel.emit()">
      <div class="anim-message-rise my-auto flex max-h-[calc(100vh-1.5rem)] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-strong)] shadow-[0_24px_60px_rgba(15,23,42,0.20)] sm:rounded-3xl" (click)="$event.stopPropagation()">
        <div class="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border)] bg-gradient-to-br from-[var(--primary-soft)] to-transparent px-4 py-4 sm:px-6 sm:py-5">
          <div class="flex items-center gap-3">
            <div class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[var(--primary-soft-border)] bg-[var(--surface-strong)] shadow-[0_2px_8px_rgba(115,191,68,0.12)] sm:h-11 sm:w-11">
              <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-[var(--primary)] stroke-[1.8] sm:h-5 sm:w-5">
                <path d="M3 3v18h18" />
                <path d="m19 9-5 5-4-4-3 3" />
              </svg>
            </div>
            <div class="min-w-0">
              <h2 class="text-base font-bold tracking-tight text-slate-900 sm:text-lg">Manage Quota</h2>
              <p class="mt-0.5 truncate text-xs text-slate-500">{{ user?.name }} · {{ user?.email }}</p>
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

        <div class="overflow-y-auto px-4 py-5 sm:px-6">
          <div class="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/40 px-4 py-4">
            <div class="flex items-start justify-between gap-4">
              <div class="min-w-0 flex-1">
                <h3 class="text-sm font-semibold text-slate-900">
                  {{ hasQuota() ? 'Current quota' : 'No quota assigned' }}
                </h3>
                <p class="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500" *ngIf="hasQuota(); else noQuotaText">
                  <span class="font-semibold text-slate-700">{{ user?.quotaUsedCount || 0 }}</span>
                  of
                  <span class="font-semibold text-slate-700">{{ user?.quotaLimit }}</span>
                  used
                  <span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide" [ngClass]="user?.quotaIsActive === false ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'">
                    <span class="h-1.5 w-1.5 rounded-full" [ngClass]="user?.quotaIsActive === false ? 'bg-amber-500' : 'bg-emerald-500'"></span>
                    {{ user?.quotaIsActive === false ? 'Inactive' : 'Active' }}
                  </span>
                </p>
                <ng-template #noQuotaText>
                  <p class="mt-1 text-xs text-slate-500">
                    Create a quota for this user by setting a limit below.
                  </p>
                </ng-template>
              </div>
              <button
                *ngIf="hasQuota()"
                type="button"
                class="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-strong)] px-3 py-1.5 text-xs font-medium text-slate-600 transition-all duration-150 hover:border-[var(--primary-soft-border)] hover:bg-[var(--muted)] hover:text-[var(--primary)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                (click)="reset.emit()"
                [disabled]="saving"
              >
                <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-none stroke-current stroke-[2]">
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
                Reset usage
              </button>
            </div>
          </div>

          <div class="mt-4 grid gap-4 sm:grid-cols-2">
            <label class="grid gap-1.5">
              <span class="text-xs font-semibold uppercase tracking-wide text-slate-600">Quota limit</span>
              <input
                class="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-strong)] px-3.5 text-sm text-slate-900 outline-none transition-all duration-150 focus:border-[var(--primary-soft-border)] focus:ring-4 focus:ring-[var(--primary-soft)]"
                type="number"
                min="1"
                [(ngModel)]="draftLimit"
                placeholder="100"
              />
            </label>

            <label class="grid gap-1.5">
              <span class="text-xs font-semibold uppercase tracking-wide text-slate-600">Quota note</span>
              <input
                class="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-strong)] px-3.5 text-sm text-slate-900 outline-none transition-all duration-150 focus:border-[var(--primary-soft-border)] focus:ring-4 focus:ring-[var(--primary-soft)]"
                type="text"
                [(ngModel)]="draftNote"
                placeholder="Optional note"
              />
            </label>
          </div>
        </div>

        <div class="flex shrink-0 items-center justify-end gap-2.5 border-t border-[var(--border)] bg-[var(--surface-muted)]/40 px-4 py-3 sm:px-6 sm:py-4">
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
            {{ saving ? 'Saving...' : (hasQuota() ? 'Save quota' : 'Create quota') }}
          </button>
        </div>
      </div>
    </div>
  `
})
export class DashboardManageQuotaModalComponent implements OnChanges {
  @Input({ required: true }) user!: DashboardUserRecord;
  @Input() saving = false;

  @Output() readonly save = new EventEmitter<DashboardQuotaPayload>();
  @Output() readonly cancel = new EventEmitter<void>();
  @Output() readonly reset = new EventEmitter<void>();

  draftLimit: string | number = '';
  draftNote = '';

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['user']) {
      this.draftLimit = this.user?.quotaLimit !== null && this.user?.quotaLimit !== undefined
        ? String(this.user.quotaLimit)
        : '';
      this.draftNote = this.user?.quotaNote ?? '';
    }
  }

  hasQuota(): boolean {
    return this.user?.quotaLimit !== null && this.user?.quotaLimit !== undefined;
  }

  hasChanges(): boolean {
    const payload = this.buildPayload();
    return !!payload;
  }

  submitChanges(): void {
    const payload = this.buildPayload();
    if (!payload) {
      return;
    }

    this.save.emit(payload);
  }

  private buildPayload(): DashboardQuotaPayload | null {
    const nextLimitValue = String(this.draftLimit ?? '').trim();
    const nextLimit = nextLimitValue ? Number(nextLimitValue) : NaN;
    const nextNote = this.draftNote.trim();
    const currentLimit = this.user?.quotaLimit ?? null;
    const currentNote = this.user?.quotaNote?.trim() ?? '';

    if (!Number.isFinite(nextLimit) || nextLimit <= 0) {
      return null;
    }

    if (nextLimit === currentLimit && nextNote === currentNote) {
      return null;
    }

    return {
      limit: nextLimit,
      ...(nextNote ? { note: nextNote } : {})
    };
  }
}
