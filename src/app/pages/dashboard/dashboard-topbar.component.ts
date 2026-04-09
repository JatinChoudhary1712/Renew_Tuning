import { Component, EventEmitter, Output } from '@angular/core';

@Component({
  standalone: true,
  selector: 'app-dashboard-topbar',
  imports: [],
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

        <div class="flex items-center gap-3">
          <img src="raise-logo-dark.svg" alt="RAISE" class="h-6 w-auto object-contain sm:h-7" />
        </div>
      </div>
    </header>
  `
})
export class DashboardTopbarComponent {
  @Output() readonly menuClick = new EventEmitter<void>();
}
