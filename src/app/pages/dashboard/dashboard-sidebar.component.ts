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
      class="fixed inset-y-0 left-0 z-30 flex shrink-0 flex-col overflow-hidden overscroll-none bg-[var(--sidebar)] text-[var(--sidebar-text-muted)] transition-all duration-200 md:static md:z-auto"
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
          (click)="homeClick.emit()"
          aria-label="Go to landing page"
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

      <nav class="flex-1 overflow-y-auto overscroll-contain px-3 py-3" *ngIf="!collapsed">
        <button
          class="mb-2 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition"
          [ngClass]="activeNav === 'users' ? 'bg-[var(--sidebar-active)] text-[var(--foreground)]' : 'text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-hover)]'"
          (click)="navChange.emit('users')"
          type="button"
        >
          <span class="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--sidebar-border)] bg-[var(--sidebar-soft)]">
            <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
              <path d="M16 19a4 4 0 0 0-8 0" />
              <circle cx="12" cy="11" r="3.25" />
            </svg>
          </span>
          Users
        </button>

        <button
          class="mb-2 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium text-[var(--sidebar-text-muted)] transition hover:bg-[var(--sidebar-hover)]"
          (click)="navChange.emit('history')"
          type="button"
        >
          <span class="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--sidebar-border)] bg-[var(--sidebar-soft)]">
            <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
              <path d="M4 12a8 8 0 1 0 2.34-5.66" />
              <path d="M4 4v5h5" />
              <path d="M12 8v4l2.5 2.5" />
            </svg>
          </span>
          History
        </button>

        <button
          class="mb-2 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium text-[var(--sidebar-text-muted)] transition hover:bg-[var(--sidebar-hover)]"
          (click)="navChange.emit('blogs')"
          type="button"
        >
          <span class="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--sidebar-border)] bg-[var(--sidebar-soft)]">
            <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
              <path d="M7 4.75h10A1.25 1.25 0 0 1 18.25 6v12A1.25 1.25 0 0 1 17 19.25H7A1.25 1.25 0 0 1 5.75 18V6A1.25 1.25 0 0 1 7 4.75Z" />
              <path d="M8.75 9h6.5M8.75 12h6.5M8.75 15h4" />
            </svg>
          </span>
          Blogs
        </button>

        <button
          class="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium text-[var(--sidebar-text-muted)] transition hover:bg-[var(--sidebar-hover)]"
          (click)="navChange.emit('scheduled-demos')"
          type="button"
        >
          <span class="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--sidebar-border)] bg-[var(--sidebar-soft)]">
            <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
              <rect x="5.75" y="6.75" width="12.5" height="11.5" rx="2" />
              <path d="M8.5 4.75v3.5M15.5 4.75v3.5M5.75 10.25h12.5" />
            </svg>
          </span>
          Scheduled Demos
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

          <button
            class="inline-flex h-10 w-10 items-center justify-center rounded-xl transition"
            [ngClass]="activeNav === 'history' ? 'bg-[var(--sidebar-active)] text-[var(--foreground)]' : 'bg-[var(--sidebar-hover)] text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-active)]'"
            (click)="navChange.emit('history')"
            aria-label="History"
            type="button"
          >
            <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
              <path d="M4 12a8 8 0 1 0 2.34-5.66" />
              <path d="M4 4v5h5" />
              <path d="M12 8v4l2.5 2.5" />
            </svg>
          </button>

          <button
            class="inline-flex h-10 w-10 items-center justify-center rounded-xl transition"
            [ngClass]="activeNav === 'blogs' ? 'bg-[var(--sidebar-active)] text-[var(--foreground)]' : 'bg-[var(--sidebar-hover)] text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-active)]'"
            (click)="navChange.emit('blogs')"
            aria-label="Blogs"
            type="button"
          >
            <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
              <path d="M7 4.75h10A1.25 1.25 0 0 1 18.25 6v12A1.25 1.25 0 0 1 17 19.25H7A1.25 1.25 0 0 1 5.75 18V6A1.25 1.25 0 0 1 7 4.75Z" />
              <path d="M8.75 9h6.5M8.75 12h6.5M8.75 15h4" />
            </svg>
          </button>

          <button
            class="inline-flex h-10 w-10 items-center justify-center rounded-xl transition"
            [ngClass]="activeNav === 'scheduled-demos' ? 'bg-[var(--sidebar-active)] text-[var(--foreground)]' : 'bg-[var(--sidebar-hover)] text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-active)]'"
            (click)="navChange.emit('scheduled-demos')"
            aria-label="Scheduled demos"
            type="button"
          >
            <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
              <rect x="5.75" y="6.75" width="12.5" height="11.5" rx="2" />
              <path d="M8.5 4.75v3.5M15.5 4.75v3.5M5.75 10.25h12.5" />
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

  @Output() readonly homeClick = new EventEmitter<void>();
  @Output() readonly navChange = new EventEmitter<DashboardNav>();
  @Output() readonly mobileClose = new EventEmitter<void>();
  @Output() readonly collapseToggle = new EventEmitter<void>();
}
