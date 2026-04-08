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
      <div class="flex items-center justify-between border-b border-[var(--sidebar-border)] bg-[var(--background)] px-3 py-2.5">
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
          class="hidden h-8 w-8 items-center justify-center rounded-md text-[var(--sidebar-text-soft)] hover:bg-[var(--sidebar-hover)] md:inline-flex"
          type="button"
          aria-label="Collapse sidebar"
          (click)="collapseToggle.emit()"
        >
          <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
            <path [attr.d]="collapsed ? 'm9 6 6 6-6 6' : 'm15 6-6 6 6 6'" />
          </svg>
        </button>
      </div>

      <nav class="flex-1 overflow-y-auto overscroll-contain px-3 py-4" *ngIf="!collapsed">
        <div class="mb-2 px-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--sidebar-text-soft)]">Admin</div>
        <button
          class="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition-all duration-150"
          [ngClass]="activeNav === 'users' ? 'bg-[var(--sidebar-active)] text-[var(--foreground)] shadow-[inset_2px_0_0_var(--primary)]' : 'text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-hover)]'"
          (click)="navChange.emit('users')"
          type="button"
        >
          <span class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--sidebar-border)] bg-[var(--sidebar-soft)] transition-colors group-hover:border-[var(--sidebar-active)]">
            <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
              <path d="M16 19a4 4 0 0 0-8 0" />
              <circle cx="12" cy="11" r="3.25" />
            </svg>
          </span>
          Users
        </button>
      </nav>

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
    </aside>
  `
})
export class DashboardSidebarComponent {
  @Input({ required: true }) activeNav!: DashboardNav;
  @Input({ required: true }) open = true;
  @Input({ required: true }) collapsed = false;

  @Output() readonly navChange = new EventEmitter<DashboardNav>();
  @Output() readonly mobileClose = new EventEmitter<void>();
  @Output() readonly collapseToggle = new EventEmitter<void>();
  @Output() readonly brandClick = new EventEmitter<void>();
}
