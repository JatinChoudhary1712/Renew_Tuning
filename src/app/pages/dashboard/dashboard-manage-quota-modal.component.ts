import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardUserRecord } from './dashboard.models';

export interface DashboardQuotaPayload {
  limit: number;
  note?: string;
}

@Component({
  standalone: true,
  selector: 'app-dashboard-manage-quota-modal',
  imports: [NgIf, FormsModule],
  template: `
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4" (click)="cancel.emit()">
      <div class="w-full max-w-xl rounded-[28px] border border-[var(--border)] bg-white p-6 shadow-[0_24px_60px_rgba(15,23,42,0.18)]" (click)="$event.stopPropagation()">
        <div class="flex items-start justify-between gap-4">
          <div>
            <h2 class="text-xl font-semibold text-slate-900">Manage Quota</h2>
            <p class="mt-1 text-sm text-slate-500">{{ user?.name }} · {{ user?.email }}</p>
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

        <div class="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-4">
          <div class="flex items-start justify-between gap-4">
            <div>
              <h3 class="text-sm font-semibold text-slate-900">
                {{ hasQuota() ? 'Current quota' : 'No quota assigned' }}
              </h3>
              <p class="mt-1 text-xs text-slate-500" *ngIf="hasQuota(); else noQuotaText">
                {{ user?.quotaUsedCount || 0 }} of {{ user?.quotaLimit }} used ·
                {{ user?.quotaIsActive === false ? 'Inactive' : 'Active' }}
              </p>
              <ng-template #noQuotaText>
                <p class="mt-1 text-xs text-slate-500">
                  Create a quota for this user by setting a limit.
                </p>
              </ng-template>
            </div>
            <button
              *ngIf="hasQuota()"
              type="button"
              class="rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              (click)="reset.emit()"
              [disabled]="saving"
            >
              Reset usage
            </button>
          </div>

          <div class="mt-4 grid gap-4 sm:grid-cols-2">
            <label class="grid gap-1.5">
              <span class="text-sm font-medium text-slate-700">Quota limit</span>
              <input
                class="h-11 rounded-xl border border-[var(--border)] px-3 text-sm text-slate-900 outline-none transition focus:border-[var(--primary)]"
                type="number"
                min="1"
                [(ngModel)]="draftLimit"
                placeholder="100"
              />
            </label>

            <label class="grid gap-1.5">
              <span class="text-sm font-medium text-slate-700">Quota note</span>
              <input
                class="h-11 rounded-xl border border-[var(--border)] px-3 text-sm text-slate-900 outline-none transition focus:border-[var(--primary)]"
                type="text"
                [(ngModel)]="draftNote"
                placeholder="Quota Update or Creation Note"
              />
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
