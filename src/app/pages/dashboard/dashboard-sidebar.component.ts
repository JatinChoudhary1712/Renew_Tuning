import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NgClass, NgIf } from '@angular/common';
import { DashboardNav } from './dashboard.models';

@Component({
  standalone: true,
  selector: 'app-dashboard-sidebar',
  imports: [NgClass, NgIf],
  host: {
    class: 'contents'
  },
  template: `
    <aside
      class="fixed inset-y-0 left-0 z-50 flex shrink-0 flex-col overflow-hidden overscroll-none bg-[var(--sidebar)] text-[var(--sidebar-text-muted)] transition-all duration-200 md:static md:z-auto"
      [ngClass]="[
        collapsed ? 'w-[56px]' : 'w-[272px]',
        open ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
      ]"
    >
      <div class="flex h-[57px] items-center border-b border-[var(--sidebar-border)] bg-[var(--background)] px-3" [ngClass]="collapsed ? 'justify-center' : 'justify-between'">
        <button
          class="flex h-9 flex-1 items-center justify-center pr-2"
          *ngIf="!collapsed"
          type="button"
          aria-label="Go to chat"
          (click)="brandClick.emit()"
        >
          <img
            src="https://dg4e57nn4fnta.cloudfront.net/logos/ReNew.svg"
            alt="ReNew Global"
            class="h-10 w-24 object-contain"
          />
        </button>

        <button
          class="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--sidebar-text-soft)] hover:bg-[var(--sidebar-hover)] md:hidden"
          type="button"
          aria-label="Close sidebar"
          (click)="mobileClose.emit()"
        >
          <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>

        <button
          class="hidden h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 md:inline-flex"
          type="button"
          aria-label="Collapse sidebar"
          (click)="collapseToggle.emit()"
        >
          <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[2.5]">
            <path [attr.d]="collapsed ? 'm9 6 6 6-6 6' : 'm15 6-6 6 6 6'" />
          </svg>
        </button>
      </div>

      <div class="flex min-h-0 flex-1 flex-col px-3 py-4" *ngIf="!collapsed">
        <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div class="mb-3 px-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--sidebar-text-soft)]">Admin</div>
          <button
            class="group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition-all duration-150"
            [ngClass]="activeNav === 'users' ? 'bg-[var(--sidebar-active)]' : 'hover:bg-[var(--sidebar-hover)]'"
            (click)="navChange.emit('users')"
            type="button"
          >
            <svg viewBox="0 0 24 24" class="h-5 w-5 fill-none stroke-current stroke-[1.8]">
              <path d="M16 19a4 4 0 0 0-8 0" />
              <circle cx="12" cy="11" r="3.25" />
            </svg>
            <span class="text-[var(--sidebar-text-muted)]">Users</span>
          </button>
        </div>
      </div>

      <div class="shrink-0 border-t border-[var(--sidebar-border)] px-3 py-3" *ngIf="!collapsed">
        <div *ngIf="usageLabel" class="mb-2 flex items-center gap-2 rounded-lg bg-[var(--sidebar-soft)] px-3 py-2">
          <span class="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[var(--primary)]"></span>
          <span class="text-[11px] font-semibold tabular-nums tracking-wide text-[var(--sidebar-text-muted)]">{{ usageLabel }}</span>
        </div>
        <div class="sidebar-profile relative">
          <button
            type="button"
            class="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-all duration-150 hover:bg-[var(--sidebar-hover)] active:scale-[0.98]"
            (click)="profileToggle.emit()"
          >
            <div class="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#73BF44] text-xs font-bold text-[var(--foreground)] ring-1 ring-[var(--sidebar-border)]">
              <img
                *ngIf="avatarUrl"
                [src]="avatarUrl"
                [alt]="(name || 'User') + ' avatar'"
                class="h-full w-full object-cover"
              />
              <ng-container *ngIf="!avatarUrl">{{ initials }}</ng-container>
            </div>
            <div class="min-w-0 flex-1">
              <div class="truncate text-[13px] font-semibold text-[var(--sidebar-text-muted)]">{{ name || 'Admin User' }}</div>
              <div class="truncate text-[11px] text-[var(--sidebar-text-soft)]">{{ email || '' }}</div>
            </div>
            <svg viewBox="0 0 24 24" class="h-4 w-4 shrink-0 fill-none stroke-[var(--sidebar-text-soft)] stroke-[2]">
              <circle cx="12" cy="6" r="1.5" />
              <circle cx="12" cy="12" r="1.5" />
              <circle cx="12" cy="18" r="1.5" />
            </svg>
          </button>

          <div
            *ngIf="profileOpen"
            class="anim-fade-in absolute bottom-full left-2 right-2 z-30 mb-2 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-strong)] p-1 shadow-[0_14px_30px_rgba(0,0,0,0.18)]"
          >
            <button
              type="button"
              class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-[var(--muted)] hover:text-[var(--primary)]"
              (click)="chatClick.emit()"
            >
              <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              Back to Chat
            </button>
            <button
              type="button"
              class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-red-600 transition-colors hover:bg-red-50"
              (click)="signOutClick.emit()"
            >
              <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" x2="9" y1="12" y2="12" />
              </svg>
              Sign out
            </button>
          </div>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto overscroll-contain p-2" *ngIf="collapsed">
        <div class="flex flex-col gap-2">
          <button
            class="inline-flex h-10 w-10 items-center justify-center rounded-xl transition"
            [ngClass]="activeNav === 'users' ? 'bg-[var(--sidebar-active)] text-[var(--foreground)]' : 'bg-[var(--sidebar-hover)] text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-active)]'"
            (click)="navChange.emit('users')"
            aria-label="Users"
            type="button"
          >
            <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
              <path d="M16 19a4 4 0 0 0-8 0" />
              <circle cx="12" cy="11" r="3.25" />
            </svg>
          </button>
        </div>
      </div>

      <div class="shrink-0 p-2" *ngIf="collapsed">
        <button
          type="button"
          class="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#73BF44] text-xs font-bold text-[var(--foreground)] ring-1 ring-[var(--sidebar-border)] transition-all duration-150 hover:ring-2 hover:ring-[var(--sidebar-active)] active:scale-95"
          (click)="profileToggle.emit()"
          aria-label="Profile"
        >
          <img
            *ngIf="avatarUrl"
            [src]="avatarUrl"
            class="h-full w-full object-cover"
          />
          <ng-container *ngIf="!avatarUrl">{{ initials }}</ng-container>
        </button>
      </div>
    </aside>
  `
})
export class DashboardSidebarComponent {
  @Input({ required: true }) activeNav!: DashboardNav;
  @Input({ required: true }) open = true;
  @Input({ required: true }) collapsed = false;
  @Input() name = '';
  @Input() initials = '';
  @Input() email = '';
  @Input() avatarUrl: string | null = null;
  @Input() profileOpen = false;
  @Input() usageLabel = '';

  @Output() readonly navChange = new EventEmitter<DashboardNav>();
  @Output() readonly mobileClose = new EventEmitter<void>();
  @Output() readonly collapseToggle = new EventEmitter<void>();
  @Output() readonly brandClick = new EventEmitter<void>();
  @Output() readonly profileToggle = new EventEmitter<void>();
  @Output() readonly chatClick = new EventEmitter<void>();
  @Output() readonly signOutClick = new EventEmitter<void>();
}
