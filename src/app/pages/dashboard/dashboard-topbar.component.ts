import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NgIf } from '@angular/common';

@Component({
  standalone: true,
  selector: 'app-dashboard-topbar',
  imports: [NgIf],
  host: {
    class: 'contents'
  },
  template: `
    <header class="relative z-40 border-b border-[var(--border)] bg-[var(--surface-strong)]/80 backdrop-blur-md">
      <div class="flex h-12 items-center justify-between px-3 sm:h-14 sm:px-6">
        <div class="flex items-center gap-3">
          <button
            class="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 transition-all duration-150 hover:bg-[var(--muted)] hover:text-[var(--primary)] active:scale-95 md:hidden"
            type="button"
            (click)="menuClick.emit()"
            aria-label="Toggle sidebar"
          >
            <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[2]">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <div class="flex items-center gap-2.5">
            <span class="hidden h-2 w-2 rounded-full bg-[var(--primary)] shadow-[0_0_10px_rgba(115,191,68,0.6)] sm:block"></span>
            <h1 class="text-[15px] font-semibold tracking-tight text-[var(--foreground)]">Admin Dashboard</h1>
          </div>
        </div>

        <div class="profile relative">
          <button
            class="inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#73BF44] text-xs font-bold text-[var(--foreground)] ring-2 ring-transparent transition-all duration-200 hover:ring-[var(--primary-soft-border)] hover:shadow-[0_2px_8px_rgba(115,191,68,0.24)] active:scale-95"
            type="button"
            (click)="profileToggle.emit()"
            aria-label="Profile menu"
          >
            <img
              *ngIf="avatarUrl; else dashboardUserInitial"
              [src]="avatarUrl"
              [alt]="(name || 'User') + ' avatar'"
              class="h-full w-full object-cover"
            />
            <ng-template #dashboardUserInitial>{{ initials }}</ng-template>
          </button>

          <div class="anim-fade-in absolute right-0 top-11 z-50 w-[min(16rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-strong)] shadow-[0_20px_48px_rgba(15,23,42,0.16),0_4px_12px_rgba(15,23,42,0.06)] sm:top-12" *ngIf="profileOpen">
            <div class="min-w-0 border-b border-[var(--border)] bg-gradient-to-br from-[var(--primary-soft)] to-transparent px-4 py-3.5">
              <div class="flex items-center gap-3">
                <div class="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#73BF44] text-sm font-bold text-[var(--foreground)]">
                  <img
                    *ngIf="avatarUrl"
                    [src]="avatarUrl"
                    [alt]="(name || 'User') + ' avatar'"
                    class="h-full w-full object-cover"
                  />
                  <ng-container *ngIf="!avatarUrl">{{ initials }}</ng-container>
                </div>
                <div class="min-w-0 flex-1">
                  <div class="truncate text-sm font-semibold text-slate-800">{{ name || 'Admin user' }}</div>
                  <div class="truncate text-xs text-slate-500">Administrator</div>
                </div>
              </div>
            </div>
            <div class="p-1.5">
              <button
                type="button"
                class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-[var(--muted)] hover:text-[var(--primary)]"
                (click)="dashboardClick.emit()"
              >
                <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                Back to Chat
              </button>
              <button
                type="button"
                class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-red-600 transition-colors hover:bg-red-50"
                (click)="signOutClick.emit()"
              >
                <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" x2="9" y1="12" y2="12" />
                </svg>
                Sign out
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  `
})
export class DashboardTopbarComponent {
  @Input({ required: true }) name = '';
  @Input({ required: true }) initials = '';
  @Input() avatarUrl: string | null = null;
  @Input({ required: true }) profileOpen = false;

  @Output() readonly menuClick = new EventEmitter<void>();
  @Output() readonly profileToggle = new EventEmitter<void>();
  @Output() readonly dashboardClick = new EventEmitter<void>();
  @Output() readonly signOutClick = new EventEmitter<void>();
}
