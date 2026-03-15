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
      class="fixed inset-y-0 left-0 z-30 flex shrink-0 flex-col overflow-hidden overscroll-none bg-[oklch(0.22_0.06_152)] text-white transition-all duration-200 md:static md:translate-x-0"
      [style.width.px]="collapsed() ? 56 : width()"
      [class.-translate-x-full]="!open()"
    >
      <div class="flex items-center justify-between border-b border-white/10 px-3 py-2.5">
        <button
          type="button"
          class="flex h-9 flex-1 items-center justify-center pr-2 text-left"
          *ngIf="!collapsed()"
          (click)="homeClicked.emit()"
        >
          <img [src]="brandIconUrl()" alt="ReNew Global" class="h-10 w-24 object-contain" />
        </button>

        <button
          class="inline-flex h-8 w-8 items-center justify-center rounded-md text-white/80 hover:bg-white/10 md:hidden"
          type="button"
          aria-label="Close sidebar"
          (click)="mobileCloseClicked.emit()"
        >
          <lucide-icon [img]="closeIcon" [size]="16" />
        </button>

        <button
          class="hidden h-8 w-8 items-center justify-center rounded-md text-white/80 hover:bg-white/10 md:inline-flex"
          type="button"
          (click)="collapseToggled.emit()"
          [attr.aria-label]="collapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
        >
          <lucide-icon [img]="collapsed() ? chevronRightIcon : chevronLeftIcon" [size]="14" />
        </button>
      </div>

      <div class="flex-1 overflow-y-auto overscroll-contain px-3 py-3" *ngIf="!collapsed()">
        <button
          class="mb-3 inline-flex h-11 w-full items-center rounded-xl bg-white/10 px-4 text-left text-sm font-semibold text-white hover:bg-white/15"
          (click)="newChatClicked.emit()"
        >
          + New chat
        </button>

        <div class="mb-3">
          <input
            type="text"
            class="h-9 w-full rounded-lg border border-white/15 bg-white/10 px-3 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-white/20"
            placeholder="Search chats"
            [value]="searchQuery()"
            (input)="searchChanged.emit(($any($event.target).value))"
          />
        </div>

        <div *ngIf="loading(); else conversationSections" class="space-y-1">
          <div class="px-1 py-1 text-[11px] uppercase tracking-wider text-white/35">Loading</div>
          <div *ngFor="let item of [1, 2, 3, 4]" class="h-9 rounded-lg bg-white/5 animate-pulse"></div>
        </div>

        <ng-template #conversationSections>
          <div *ngIf="conversationGroups().length === 0" class="px-2 py-6 text-center text-xs text-white/40">
            No conversations yet
          </div>

          <div *ngFor="let group of conversationGroups(); trackBy: trackConversationGroup" class="mb-3">
            <div class="mb-2 flex items-center justify-between px-1 text-[11px] uppercase tracking-[0.18em] text-white/38">
              <span>{{ group.label }}</span>
              <span>{{ group.conversations.length }}</span>
            </div>

            <div
              *ngFor="let conv of group.conversations; trackBy: trackConversation"
              class="conversation-menu group mb-1 flex items-start gap-2 rounded-lg px-2 py-2 transition-colors"
              [ngClass]="conv.isActive ? 'bg-white/15' : 'hover:bg-white/10'"
            >
              <button
                class="min-w-0 flex-1 rounded-md text-left"
                (click)="conversationSelected.emit(conv.id)"
              >
                <span class="block truncate text-sm font-medium leading-6 text-white">{{ conv.title }}</span>
                <span class="mt-0.5 block text-xs font-normal tracking-[0.01em] text-white/46">{{ conv.subtitle }}</span>
              </button>

              <div class="relative shrink-0">
                <button
                  class="inline-flex h-8 w-8 items-center justify-center rounded-md text-white/60 opacity-0 transition hover:bg-white/10 hover:text-white group-hover:opacity-100"
                  [class.opacity-100]="openConversationMenuId() === conv.id"
                  type="button"
                  (click)="conversationMenuToggled.emit({ id: conv.id, event: $event })"
                  aria-label="Conversation options"
                >
                  <lucide-icon [img]="ellipsisIcon" [size]="15" />
                </button>

                <div
                  *ngIf="openConversationMenuId() === conv.id"
                  class="absolute right-0 top-9 z-20 min-w-[9rem] overflow-hidden rounded-xl border border-white/10 bg-[oklch(0.24_0.05_152)] p-1 shadow-xl"
                >
                  <button
                    type="button"
                    class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-200 transition hover:bg-red-500/15 hover:text-red-100"
                    (click)="deleteClicked.emit(conv.id)"
                  >
                    <lucide-icon [img]="trash2Icon" [size]="14" />
                    Delete
                  </button>
                </div>
              </div>
            </div>
          </div>
        </ng-template>
      </div>

      <div class="p-2" *ngIf="collapsed()">
        <button
          class="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-base font-semibold text-white hover:bg-white/15"
          (click)="newChatClicked.emit()"
          aria-label="New chat"
        >
          +
        </button>
      </div>

      <span class="pointer-events-none absolute right-0 top-0 hidden h-full w-px bg-white/10 md:block"></span>

      <button
        *ngIf="!collapsed()"
        type="button"
        class="absolute right-0 top-0 hidden h-full w-2 cursor-col-resize md:block"
        (mousedown)="resizeStarted.emit($event)"
        aria-label="Resize sidebar"
      >
        <span
          class="absolute right-0 top-0 h-full w-px transition-colors"
          [ngClass]="resizing() ? 'bg-emerald-400' : 'bg-transparent hover:bg-emerald-400/60'"
        ></span>
      </button>
    </aside>
  `
})
export class ChatSidebarComponent {
  readonly open = input.required<boolean>();
  readonly collapsed = input.required<boolean>();
  readonly loading = input.required<boolean>();
  readonly width = input.required<number>();
  readonly resizing = input.required<boolean>();
  readonly brandIconUrl = input.required<string>();
  readonly searchQuery = input.required<string>();
  readonly conversationGroups = input.required<SidebarConversationGroup[]>();
  readonly openConversationMenuId = input.required<string | null>();

  readonly homeClicked = output<void>();
  readonly mobileCloseClicked = output<void>();
  readonly collapseToggled = output<void>();
  readonly newChatClicked = output<void>();
  readonly searchChanged = output<string>();
  readonly conversationSelected = output<string>();
  readonly conversationMenuToggled = output<{ id: string; event: Event }>();
  readonly deleteClicked = output<string>();
  readonly resizeStarted = output<MouseEvent>();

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
}
