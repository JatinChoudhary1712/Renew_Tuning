import { Component, input, output } from '@angular/core';
import { NgClass, NgFor, NgIf } from '@angular/common';
import {
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  LucideAngularModule,
  Trash2,
  X
} from 'lucide-angular';
import { SidebarConversationGroup } from './chat.models';

@Component({
  standalone: true,
  selector: 'app-chat-sidebar',
  host: {
    class: 'contents'
  },
  imports: [NgFor, NgIf, NgClass, LucideAngularModule],
  template: `
    <aside
      class="fixed inset-y-0 left-0 z-50 flex shrink-0 flex-col overflow-hidden overscroll-none bg-[var(--sidebar)] text-[var(--sidebar-text-muted)] transition-all duration-200 md:static md:z-auto md:translate-x-0"
      [style.width.px]="collapsed() ? 56 : width()"
      [class.-translate-x-full]="!open()"
    >
      <div class="flex h-[57px] items-center border-b border-[var(--sidebar-border)] bg-[var(--background)] px-3" [ngClass]="collapsed() ? 'justify-center' : 'justify-between'">
        <div
          class="flex h-9 flex-1 items-center justify-center pr-2"
          *ngIf="!collapsed()"
        >
          <img [src]="brandIconUrl()" alt="ReNew Global" class="h-10 w-24 object-contain" />
        </div>

        <button
          class="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--sidebar-text-soft)] hover:bg-[var(--sidebar-hover)] md:hidden"
          type="button"
          aria-label="Close sidebar"
          (click)="mobileCloseClicked.emit()"
        >
          <lucide-icon [img]="closeIcon" [size]="16" />
        </button>

        <button
          class="hidden h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 md:inline-flex"
          type="button"
          (click)="collapseToggled.emit()"
          [attr.aria-label]="collapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
        >
          <lucide-icon [img]="collapsed() ? chevronRightIcon : chevronLeftIcon" [size]="14" />
        </button>
      </div>

      <div class="flex min-h-0 flex-1 flex-col px-3 py-3" *ngIf="!collapsed()">
        <button
          class="mb-3 inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--sidebar-border)] bg-[var(--sidebar-hover)] px-4 text-sm font-semibold text-[var(--sidebar-text-muted)] transition-all duration-150 hover:border-[var(--sidebar-active)] hover:bg-[var(--sidebar-active)] hover:shadow-[0_2px_8px_rgba(0,0,0,0.16)] active:scale-[0.98]"
          (click)="newChatClicked.emit()"
        >
          <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 5v14" />
            <path d="M5 12h14" />
          </svg>
          New chat
        </button>

        <div class="relative mb-3 shrink-0">
          <svg viewBox="0 0 24 24" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sidebar-text-soft)]" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            type="text"
            class="h-9 w-full rounded-lg border border-[var(--sidebar-border)] bg-[var(--sidebar-hover)] pl-9 pr-3 text-sm text-[var(--sidebar-text-muted)] placeholder:text-[var(--sidebar-text-soft)] transition-all duration-150 focus:border-[var(--sidebar-active)] focus:bg-[var(--sidebar-active)] focus:outline-none focus:ring-2 focus:ring-[var(--sidebar-border)]"
            placeholder="Search chats"
            [value]="searchQuery()"
            (input)="searchChanged.emit(($any($event.target).value))"
          />
        </div>

        <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div *ngIf="loading(); else conversationSections" class="space-y-1">
            <div class="px-1 py-1 text-[11px] uppercase tracking-wider text-[var(--sidebar-text-soft)]">Loading</div>
            <div *ngFor="let item of [1, 2, 3, 4]" class="h-9 rounded-lg bg-white/5 animate-pulse"></div>
          </div>

          <ng-template #conversationSections>
            <div *ngIf="conversationGroups().length === 0" class="px-2 py-6 text-center text-xs text-[var(--sidebar-text-soft)]">
              No conversations yet
            </div>

            <div *ngFor="let group of conversationGroups(); trackBy: trackConversationGroup" class="mb-3">
              <div class="mb-2 flex items-center justify-between px-1 text-[11px] uppercase tracking-[0.18em] text-[var(--sidebar-text-soft)]">
                <span>{{ group.label }}</span>
                <span>{{ group.conversations.length }}</span>
              </div>

              <div
                *ngFor="let conv of group.conversations; trackBy: trackConversation"
                class="conversation-menu group relative mb-0.5 flex items-center gap-2 rounded-lg px-2.5 py-2 transition-all duration-150"
                [ngClass]="conv.isActive ? 'bg-[var(--sidebar-active)]' : 'hover:bg-[var(--sidebar-hover)]'"
              >
                <button
                  class="min-w-0 flex-1 rounded-md text-left"
                  (click)="handleConversationClick(conv.id)"
                  (touchstart)="startLongPress(conv.id, $event)"
                  (touchend)="endLongPress(conv.id)"
                  (touchcancel)="cancelLongPress()"
                  (touchmove)="cancelLongPress()"
                >
                  <span class="block truncate text-[13px] font-medium leading-5 text-[var(--sidebar-text-muted)]">{{ conv.title }}</span>
                </button>

                <div class="relative shrink-0">
                  <button
                    class="hidden h-8 w-8 items-center justify-center rounded-md text-[var(--sidebar-text-soft)] opacity-0 transition hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-text-muted)] group-hover:opacity-100 md:inline-flex"
                    [class.opacity-100]="openConversationMenuId() === conv.id"
                    type="button"
                    (click)="conversationMenuToggled.emit({ id: conv.id, event: $event })"
                    aria-label="Conversation options"
                  >
                    <lucide-icon [img]="ellipsisIcon" [size]="15" />
                  </button>

                </div>

                <div
                  *ngIf="openConversationMenuId() === conv.id"
                  class="absolute right-2 z-20 min-w-[10.5rem] overflow-hidden rounded-2xl border border-[var(--sidebar-border)] bg-[color-mix(in_oklch,var(--sidebar)_92%,white)] p-1.5 shadow-[0_14px_30px_rgba(0,0,0,0.22)] md:right-0 md:min-w-[9rem] md:rounded-xl md:p-1 md:shadow-xl"
                  [ngClass]="
                    openConversationMenuDirection() === 'up'
                      ? 'bottom-full mb-2 md:bottom-9 md:mb-0'
                      : 'top-full mt-2 md:top-9 md:mt-0'
                  "
                >
                  <button
                    type="button"
                    class="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-[15px] text-red-200 transition hover:bg-red-500/15 hover:text-red-100 md:rounded-lg md:px-3 md:py-2 md:text-sm"
                    (click)="deleteClicked.emit(conv.id)"
                  >
                    <lucide-icon [img]="trash2Icon" [size]="16" class="md:[&>*]:h-[14px] md:[&>*]:w-[14px]" />
                    Delete
                  </button>
                </div>
              </div>
            </div>
          </ng-template>
        </div>
      </div>

      <div class="shrink-0 border-t border-[var(--sidebar-border)] px-3 py-3" *ngIf="!collapsed()">
        <div *ngIf="usageLabel()" class="mb-2 flex items-center gap-2 rounded-lg bg-[var(--sidebar-soft)] px-3 py-2">
          <span class="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[var(--primary)]"></span>
          <span class="text-[11px] font-semibold tabular-nums tracking-wide text-[var(--sidebar-text-muted)]">{{ usageLabel() }}</span>
        </div>
        <div class="sidebar-profile relative">
          <button
            type="button"
            class="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-all duration-150 hover:bg-[var(--sidebar-hover)] active:scale-[0.98]"
            (click)="profileClicked.emit()"
          >
            <div class="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#73BF44] text-xs font-bold text-[var(--foreground)]">
              <img
                *ngIf="userAvatarUrl()"
                [src]="userAvatarUrl()"
                [alt]="(userName() || 'User') + ' avatar'"
                class="h-full w-full object-cover"
              />
              <ng-container *ngIf="!userAvatarUrl()">{{ userInitial() }}</ng-container>
            </div>
            <div class="min-w-0 flex-1">
              <div class="truncate text-[13px] font-semibold text-[var(--sidebar-text-muted)]">{{ userName() || 'User' }}</div>
              <div class="truncate text-[11px] text-[var(--sidebar-text-soft)]">{{ userEmail() || '' }}</div>
            </div>
            <svg viewBox="0 0 24 24" class="h-4 w-4 shrink-0 fill-none stroke-[var(--sidebar-text-soft)] stroke-[2]">
              <circle cx="12" cy="6" r="1.5" />
              <circle cx="12" cy="12" r="1.5" />
              <circle cx="12" cy="18" r="1.5" />
            </svg>
          </button>

          <div
            *ngIf="profileOpen()"
            class="anim-fade-in absolute bottom-full left-2 right-2 z-30 mb-2 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-strong)] p-1 shadow-[0_14px_30px_rgba(0,0,0,0.18)]"
          >
            <button
              *ngIf="isAdmin()"
              type="button"
              class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-[var(--muted)] hover:text-[var(--primary)]"
              (click)="dashboardClicked.emit()"
            >
              <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[1.8]">
                <rect width="7" height="9" x="3" y="3" rx="1" />
                <rect width="7" height="5" x="14" y="3" rx="1" />
                <rect width="7" height="9" x="14" y="12" rx="1" />
                <rect width="7" height="5" x="3" y="16" rx="1" />
              </svg>
              Dashboard
            </button>
            <button
              type="button"
              class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-red-600 transition-colors hover:bg-red-50"
              (click)="signOutClicked.emit()"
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

      <div class="flex flex-1 flex-col p-2" *ngIf="collapsed()">
        <button
          class="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--sidebar-hover)] text-base font-semibold text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-active)]"
          (click)="newChatClicked.emit()"
          aria-label="New chat"
        >
          +
        </button>
        <div class="flex-1"></div>
        <button
          type="button"
          class="mt-2 inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#73BF44] text-xs font-bold text-[var(--foreground)] transition-all duration-150 hover:ring-2 hover:ring-[var(--sidebar-active)] active:scale-95"
          (click)="profileClicked.emit()"
          aria-label="Profile"
        >
          <img
            *ngIf="userAvatarUrl()"
            [src]="userAvatarUrl()"
            class="h-full w-full object-cover"
          />
          <ng-container *ngIf="!userAvatarUrl()">{{ userInitial() }}</ng-container>
        </button>
      </div>

      <span class="pointer-events-none absolute right-0 top-0 hidden h-full w-px bg-[var(--sidebar-border)] md:block"></span>

      <button
        *ngIf="!collapsed()"
        type="button"
        class="absolute right-0 top-0 hidden h-full w-2 cursor-col-resize md:block"
        (mousedown)="resizeStarted.emit($event)"
        aria-label="Resize sidebar"
      >
        <span
          class="absolute right-0 top-0 h-full w-px transition-colors"
          [ngClass]="resizing() ? 'bg-[#76ba43]' : 'bg-transparent hover:bg-[#76ba43]/60'"
        ></span>
      </button>
    </aside>
  `
})
export class ChatSidebarComponent {
  private longPressTimer: ReturnType<typeof window.setTimeout> | null = null;
  private suppressNextClickForId: string | null = null;

  readonly open = input.required<boolean>();
  readonly collapsed = input.required<boolean>();
  readonly loading = input.required<boolean>();
  readonly width = input.required<number>();
  readonly resizing = input.required<boolean>();
  readonly brandIconUrl = input.required<string>();
  readonly searchQuery = input.required<string>();
  readonly conversationGroups = input.required<SidebarConversationGroup[]>();
  readonly openConversationMenuId = input.required<string | null>();
  readonly openConversationMenuDirection = input<'up' | 'down'>('down');
  readonly userName = input<string | null>(null);
  readonly userEmail = input<string | null>(null);
  readonly userInitial = input<string>('U');
  readonly userAvatarUrl = input<string | null>(null);
  readonly profileOpen = input<boolean>(false);
  readonly isAdmin = input<boolean>(false);
  readonly usageLabel = input<string>('');

  readonly mobileCloseClicked = output<void>();
  readonly collapseToggled = output<void>();
  readonly newChatClicked = output<void>();
  readonly searchChanged = output<string>();
  readonly conversationSelected = output<string>();
  readonly conversationMenuToggled = output<{ id: string; event: Event }>();
  readonly deleteClicked = output<string>();
  readonly resizeStarted = output<MouseEvent>();
  readonly profileClicked = output<void>();
  readonly dashboardClicked = output<void>();
  readonly signOutClicked = output<void>();

  readonly closeIcon = X;
  readonly chevronLeftIcon = ChevronLeft;
  readonly chevronRightIcon = ChevronRight;
  readonly ellipsisIcon = Ellipsis;
  readonly trash2Icon = Trash2;

  // Group labels are stable ("Today", "Yesterday", date string), so they make
  // a better trackBy key than the loop index when the sidebar refreshes.
  trackConversationGroup(_index: number, group: SidebarConversationGroup): string {
    return group.label;
  }

  trackConversation(_index: number, conversation: SidebarConversationGroup['conversations'][number]): string {
    return conversation.id;
  }

  handleConversationClick(id: string): void {
    if (this.suppressNextClickForId === id) {
      this.suppressNextClickForId = null;
      return;
    }

    this.conversationSelected.emit(id);
  }

  startLongPress(id: string, event: TouchEvent): void {
    if (typeof window === 'undefined' || window.innerWidth >= 768) {
      return;
    }

    this.cancelLongPress();
    this.longPressTimer = window.setTimeout(() => {
      this.suppressNextClickForId = id;
      this.conversationMenuToggled.emit({ id, event });
      this.longPressTimer = null;
    }, 450);
  }

  endLongPress(id: string): void {
    if (this.suppressNextClickForId === id) {
      return;
    }

    this.cancelLongPress();
  }

  cancelLongPress(): void {
    if (this.longPressTimer !== null) {
      window.clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }
}
