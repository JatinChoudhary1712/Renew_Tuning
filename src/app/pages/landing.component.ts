import { AfterViewInit, Component, HostListener, signal } from '@angular/core';
import { NgIf } from '@angular/common';
import { Router } from '@angular/router';
import { AppStateService } from '../shared/app-state.service';
import { resolveAvatarUrl } from '../shared/avatar.util';
import {
  BarChart3,
  LucideAngularModule,
  MessageCircle,
  PieChart,
  TrendingUp,
  Wallet,
  Leaf,
  LogOut
} from 'lucide-angular';

@Component({
  standalone: true,
  selector: 'app-landing',
  imports: [NgIf, LucideAngularModule],
  template: `
    <div class="relative min-h-screen overflow-hidden bg-[var(--background)] text-slate-900">
      <div class="pointer-events-none absolute inset-0 overflow-hidden">
        <div class="absolute -right-1/4 -top-1/4 h-[800px] w-[800px] rounded-full bg-[var(--primary-soft)] blur-3xl"></div>
        <div class="absolute -bottom-1/4 -left-1/4 h-[620px] w-[620px] rounded-full bg-[color-mix(in_oklch,var(--muted)_82%,transparent)] blur-3xl"></div>
      </div>

      <header class="sticky top-0 z-30 border-b border-emerald-100/70 bg-white/70 backdrop-blur">
        <div class="mx-auto flex h-16 max-w-5xl items-center justify-between px-2">
          <div
            class="flex items-center gap-2.5 opacity-0 transition-all duration-500"
            [class.opacity-100]="animateReady()"
          >
            <img [src]="brandIconUrl" alt="ReNew Global" class="h-10 w-24 object-contain" />
          </div>

          <div class="profile relative flex items-center" *ngIf="currentUser; else guestAction">
            <button
              type="button"
              class="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[var(--primary)] text-sm font-bold text-[var(--primary-foreground)]"
              (click)="toggleProfile()"
              aria-label="Open profile menu"
            >
              <img
                *ngIf="userAvatarUrl; else landingUserInitial"
                [src]="userAvatarUrl"
                [alt]="(currentUser?.name || 'User') + ' avatar'"
                class="h-full w-full object-cover"
              />
              <ng-template #landingUserInitial>{{ userInitial }}</ng-template>
            </button>

            <div
              *ngIf="profileOpen()"
              class="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg"
            >
              <div class="min-w-0 border-b border-slate-100 px-3 py-2">
                <div class="truncate text-sm font-semibold text-slate-800" [title]="currentUser?.name || 'Guest user'">{{ currentUser?.name || 'Guest user' }}</div>
                <div class="truncate text-xs text-slate-500" [title]="currentUser?.email || 'Not signed in'">{{ currentUser?.email || 'Not signed in' }}</div>
              </div>
              <button
                type="button"
                class="block w-full border-b border-slate-100 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                (click)="goToPrimaryWorkspace()"
              >
                {{ isAdmin ? 'Dashboard' : 'Chat' }}
              </button>
              <button
                type="button"
                class="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                (click)="signOut()"
              >
                <lucide-icon [img]="logOutIcon" [size]="14" />
                Sign out
              </button>
            </div>
          </div>

          <ng-template #guestAction>
            <button
              type="button"
              class="inline-flex items-center rounded-full border border-[var(--primary-soft-border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--primary)] transition hover:bg-[var(--muted)]"
              (click)="goToChat()"
            >
              Sign in
            </button>
          </ng-template>
        </div>
      </header>

      <main class="relative z-10 mx-auto max-w-5xl px-2 pb-20 pt-10 sm:pt-12">
        <div class="mx-auto max-w-2xl text-center">
          <div
            class="inline-flex translate-y-3 items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-sm font-medium text-emerald-700 opacity-0 transition-all duration-500"
            [class.translate-y-0]="animateReady()"
            [class.opacity-100]="animateReady()"
          >
            <lucide-icon [img]="leafIcon" [size]="14" class="text-emerald-700" />
            SPV Financial Intelligence
          </div>

          <h1
            class="mt-5 translate-y-3 text-3xl font-bold leading-[1.1] tracking-tight text-slate-900 opacity-0 transition-all delay-75 duration-500 sm:text-5xl lg:text-6xl"
            [class.translate-y-0]="animateReady()"
            [class.opacity-100]="animateReady()"
          >
            Talk to your
            <span class="block text-emerald-700">financial model</span>
          </h1>

          <p
            class="mx-auto mt-4 max-w-2xl translate-y-3 text-base leading-8 text-slate-600 opacity-0 transition-all delay-150 duration-500 sm:text-lg md:text-xl"
            [class.translate-y-0]="animateReady()"
            [class.opacity-100]="animateReady()"
          >
            Ask questions about EBITDA, cashflows, leverage ratios, project returns,
            and debt schedules powered by ReNew Global's SPV data.
          </p>
        </div>

        <section
          class="mx-auto mt-9 max-w-3xl translate-y-3 rounded-2xl opacity-0 transition-all delay-200 duration-500"
          [class.translate-y-0]="animateReady()"
          [class.opacity-100]="animateReady()"
        >
          <button
            type="button"
            class="group flex w-full items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left shadow-sm transition-all duration-300 hover:border-[var(--primary-soft-border)] hover:shadow-md sm:items-center sm:gap-4 sm:p-6"
            (click)="goToChat()"
          >
            <div class="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] transition-colors group-hover:bg-[var(--primary-soft-border)]">
              <lucide-icon [img]="messageCircleIcon" [size]="20" />
            </div>
            <div class="min-w-0 flex-1">
              <h3 class="text-lg font-semibold text-slate-900">Ask your financial model</h3>
              <ul class="mt-1 space-y-0.5 text-sm text-slate-600">
                <li>"What's our current debt-to-equity ratio?"</li>
                <li>"Show EBITDA trend vs comparative"</li>
                <li>"Break down operating cashflow"</li>
              </ul>
              <div class="mt-2 flex w-full items-center justify-end text-xs font-medium text-[var(--primary)] transition-transform group-hover:translate-x-1 sm:hidden">
                Chat now →
              </div>
            </div>
            <div class="hidden shrink-0 text-sm font-medium text-[var(--primary)] transition-transform group-hover:translate-x-1 sm:block">
              Chat now →
            </div>
          </button>
        </section>

        <section class="mx-auto mt-10 grid max-w-5xl gap-4 sm:grid-cols-2">
          <article
            class="group translate-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 opacity-0 transition-all delay-200 duration-500 hover:-translate-y-px hover:shadow-xl hover:shadow-emerald-100/70"
            [class.translate-y-0]="animateReady()"
            [class.opacity-100]="animateReady()"
          >
            <div class="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] transition group-hover:scale-105">
              <lucide-icon [img]="trendingUpIcon" [size]="18" />
            </div>
            <h4 class="text-lg font-semibold text-slate-900">Profitability Analysis</h4>
            <p class="mt-2 text-sm leading-relaxed text-slate-600">Query EBITDA margins, PAT margins, effective tax rates, and comparative performance across periods</p>
          </article>

          <article
            class="group translate-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 opacity-0 transition-all delay-300 duration-500 hover:-translate-y-px hover:shadow-xl hover:shadow-emerald-100/70"
            [class.translate-y-0]="animateReady()"
            [class.opacity-100]="animateReady()"
          >
            <div class="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] transition group-hover:scale-105">
              <lucide-icon [img]="barChart3Icon" [size]="18" />
            </div>
            <h4 class="text-lg font-semibold text-slate-900">Cashflow & Leverage</h4>
            <p class="mt-2 text-sm leading-relaxed text-slate-600">Analyze operating cashflows, debt-to-equity ratios, WACC, coverage ratios, and debt maturity schedules</p>
          </article>

          <article
            class="group translate-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 opacity-0 transition-all delay-[400ms] duration-500 hover:-translate-y-px hover:shadow-xl hover:shadow-emerald-100/70"
            [class.translate-y-0]="animateReady()"
            [class.opacity-100]="animateReady()"
          >
            <div class="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] transition group-hover:scale-105">
              <lucide-icon [img]="pieChartIcon" [size]="18" />
            </div>
            <h4 class="text-lg font-semibold text-slate-900">ROI & Project Metrics</h4>
            <p class="mt-2 text-sm leading-relaxed text-slate-600">Explore capital employed to EBITDA, ROEP, ROCF, ROCE, and intercompany expense breakdowns</p>
          </article>

          <article
            class="group translate-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 opacity-0 transition-all delay-500 duration-500 hover:-translate-y-px hover:shadow-xl hover:shadow-emerald-100/70"
            [class.translate-y-0]="animateReady()"
            [class.opacity-100]="animateReady()"
          >
            <div class="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] transition group-hover:scale-105">
              <lucide-icon [img]="walletIcon" [size]="18" />
            </div>
            <h4 class="text-lg font-semibold text-slate-900">Financial Position</h4>
            <p class="mt-2 text-sm leading-relaxed text-slate-600">Review equity, external and internal debt, lease liabilities, working capital, and fund applications</p>
          </article>
        </section>
      </main>

      <footer class="relative z-10 border-t border-[var(--border)] bg-white/60">
        <div class="mx-auto flex min-h-14 max-w-5xl flex-col items-center justify-center gap-1 px-3 py-3 text-[11px] text-slate-600 sm:h-14 sm:flex-row sm:justify-between sm:px-2 sm:py-0 sm:text-sm">
          <span class="inline-flex items-center">
            <img [src]="brandIconUrl" alt="ReNew Global" class="h-6 w-20 object-contain" />
          </span>
          <span class="text-center sm:text-right">© 2026 ReNew Global. All rights reserved.</span>
        </div>
      </footer>
    </div>
  `
})
export class LandingComponent implements AfterViewInit {
  readonly brandIconUrl = 'https://dg4e57nn4fnta.cloudfront.net/logos/ReNew.svg';
  readonly leafIcon = Leaf;
  readonly messageCircleIcon = MessageCircle;
  readonly trendingUpIcon = TrendingUp;
  readonly barChart3Icon = BarChart3;
  readonly pieChartIcon = PieChart;
  readonly walletIcon = Wallet;
  readonly logOutIcon = LogOut;
  animateReady = signal(false);
  profileOpen = signal(false);

  constructor(
    private router: Router,
    private appState: AppStateService
  ) {}

  ngAfterViewInit(): void {
    requestAnimationFrame(() => this.animateReady.set(true));
  }

  get currentUser() {
    return this.appState.currentUser();
  }

  get isAdmin(): boolean {
    return this.currentUser?.role === 'admin';
  }

  get userInitial(): string {
    const user = this.currentUser;
    if (!user) {
      return '?';
    }

    return user.name.trim().charAt(0).toUpperCase() || 'U';
  }

  get userAvatarUrl(): string | null {
    return resolveAvatarUrl(this.currentUser?.avatar);
  }

  @HostListener('document:click', ['$event'])
  handleClick(event: Event): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.profile')) {
      this.profileOpen.set(false);
    }
  }

  toggleProfile(): void {
    this.profileOpen.update((value) => !value);
  }

  // CTA entry point: signed users go to chat, others to sign-in.
  goToChat(): void {
    if (this.appState.currentUser()) {
      this.router.navigate(['chat']);
      return;
    }
    this.router.navigate(['signin']);
  }

  goToPrimaryWorkspace(): void {
    this.profileOpen.set(false);
    this.router.navigate([this.isAdmin ? 'dashboard' : 'chat']);
  }

  signOut(): void {
    this.profileOpen.set(false);
    this.appState.clearCurrentUser();
    this.router.navigate(['/']);
  }
}
