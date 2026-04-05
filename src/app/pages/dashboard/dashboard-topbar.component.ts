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
    <header class="border-b border-[var(--border)] bg-[var(--background)]">
      <div class="flex h-12 items-center justify-between px-3 md:px-4">
        <div class="flex items-center">
          <button
            class="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-700 hover:bg-slate-200 md:hidden"
            type="button"
            (click)="menuClick.emit()"
            aria-label="Toggle sidebar"
          >
            <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        </div>

        <div class="profile relative">
          <button
            class="inline-flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[var(--primary)] text-xs font-bold text-[var(--primary-foreground)]"
            type="button"
            (click)="profileToggle.emit()"
          >
            <img
              *ngIf="avatarUrl; else dashboardUserInitial"
              [src]="avatarUrl"
              [alt]="(name || 'User') + ' avatar'"
              class="h-full w-full object-cover"
            />
            <ng-template #dashboardUserInitial>{{ initials }}</ng-template>
          </button>

          <div class="absolute right-0 top-10 z-50 w-40 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg" *ngIf="profileOpen">
            <div class="border-b border-slate-100 px-3 py-2">
              <div class="text-sm font-semibold text-slate-800">{{ name || 'Admin user' }}</div>
            </div>
            <button
              type="button"
              class="block w-full border-b border-slate-100 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
              (click)="dashboardClick.emit()"
            >
              Chat
            </button>
            <button
              type="button"
              class="block w-full px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
              (click)="signOutClick.emit()"
            >
              Sign out
            </button>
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
