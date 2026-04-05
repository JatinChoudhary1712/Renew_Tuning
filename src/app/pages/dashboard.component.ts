import { Component, HostListener, OnInit, inject, signal } from '@angular/core';
import { AppStateService } from '../shared/app-state.service';
import { DashboardEditUserModalComponent, DashboardEditUserPayload } from './dashboard/dashboard-edit-user-modal.component';
import { DashboardSidebarComponent } from './dashboard/dashboard-sidebar.component';
import { DashboardTopbarComponent } from './dashboard/dashboard-topbar.component';
import { DashboardUsersSectionComponent } from './dashboard/dashboard-users-section.component';
import { DashboardNav, DashboardUserRecord } from './dashboard/dashboard.models';
import { NgIf, NgSwitch, NgSwitchCase, NgSwitchDefault } from '@angular/common';
import { Router } from '@angular/router';
import { UsersApiService } from '../shared/api/users-api.service';
import { ApiUser } from '../shared/api/types';
import { ChatToasterComponent } from './chat/chat-toaster.component';
import { ToastMessage } from './chat/chat.models';
import { resolveAvatarUrl } from '../shared/avatar.util';

@Component({
  standalone: true,
  selector: 'app-dashboard',
  host: {
    class: 'block h-dvh overflow-hidden overscroll-none'
  },
  imports: [
    NgIf,
    NgSwitch,
    NgSwitchCase,
    NgSwitchDefault,
    DashboardEditUserModalComponent,
    DashboardSidebarComponent,
    DashboardTopbarComponent,
    DashboardUsersSectionComponent,
    ChatToasterComponent
  ],
  template: `
    <div class="flex h-full overflow-hidden overscroll-none bg-[var(--background)] text-slate-900">
      <div
        class="fixed inset-0 z-20 bg-black/25 md:hidden"
        *ngIf="sidebarOpen()"
        (click)="toggleSidebar()"
      ></div>

      <div class="flex min-h-0 w-full">
        <app-dashboard-sidebar
          [activeNav]="activeNav()"
          [open]="sidebarOpen()"
          [collapsed]="sidebarCollapsed()"
          (homeClick)="goToLanding()"
          (navChange)="setActiveNav($event)"
          (mobileClose)="toggleSidebar()"
          (collapseToggle)="toggleSidebarCollapse()"
        />

        <section class="flex min-h-0 min-w-0 flex-1 flex-col">
          <app-dashboard-topbar
            [name]="profileName()"
            [initials]="profileInitials()"
            [avatarUrl]="profileAvatar()"
            [profileOpen]="profileOpen()"
            (menuClick)="toggleSidebar()"
            (profileToggle)="toggleProfile()"
            (dashboardClick)="goToChat()"
            (signOutClick)="signOut()"
          />

          <main class="flex-1 overflow-y-auto overscroll-contain bg-[var(--background)] px-5 py-6 sm:px-8 sm:py-8">
            <div [ngSwitch]="activeNav()">
              <div *ngSwitchCase="'users'" class="mx-auto max-w-7xl">
                <div *ngIf="usersLoading()" class="rounded-[24px] border border-[var(--border)] bg-[var(--surface-strong)] px-6 py-16 text-center text-sm text-slate-400 shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
                  Loading users...
                </div>

                <app-dashboard-users-section
                  *ngIf="!usersLoading()"
                  [users]="paginatedUsers()"
                  [searchTerm]="searchTerm"
                  [formatJoinedDate]="formatJoinedDate.bind(this)"
                  [currentPage]="currentPage()"
                  [totalPages]="totalPages()"
                  [totalItems]="filteredUsers().length"
                  [rangeStart]="rangeStart()"
                  [rangeEnd]="rangeEnd()"
                  [pageSize]="pageSize()"
                  (searchTermChange)="updateSearchTerm($event)"
                  (export)="exportUsers()"
                  (edit)="openEditUser($event)"
                  (verify)="verifyUser($event)"
                  (remove)="removeUser($event)"
                  (previousPage)="previousPage()"
                  (nextPage)="nextPage()"
                  (pageSizeChange)="updatePageSize($event)"
                />
              </div>

              <div *ngSwitchDefault class="mx-auto max-w-7xl rounded-[28px] border border-slate-200 bg-white px-8 py-16 text-center shadow-[0_16px_40px_rgba(15,23,42,0.05)]">
                <h2 class="text-2xl font-semibold text-slate-900">{{ sectionTitle() }}</h2>
                <p class="mt-3 text-sm text-slate-500">
                  Coming Soon.
                </p>
              </div>
            </div>
          </main>
        </section>
      </div>

      <app-dashboard-edit-user-modal
        *ngIf="editingUser()"
        [user]="editingUser()!"
        [saving]="updatingUser()"
        [disableRoleChange]="isEditingCurrentUser()"
        (cancel)="closeEditUser()"
        (save)="saveEditedUser($event)"
      />

      <app-chat-toaster [toasts]="toasts()" />

    </div>
  `
})
export class DashboardComponent implements OnInit {
  private readonly appState = inject(AppStateService);
  private readonly router = inject(Router);
  private readonly usersApi = inject(UsersApiService);

  readonly currentUser = this.appState.currentUser;

  readonly activeNav = signal<DashboardNav>('users');
  readonly sidebarOpen = signal(false);
  readonly sidebarCollapsed = signal(false);
  readonly profileOpen = signal(false);
  readonly users = signal<DashboardUserRecord[]>([]);
  readonly usersLoading = signal(false);
  readonly toasts = signal<ToastMessage[]>([]);
  readonly editingUser = signal<DashboardUserRecord | null>(null);
  readonly updatingUser = signal(false);
  readonly currentPage = signal(1);
  readonly pageSize = signal(10);

  searchTerm = '';

  ngOnInit(): void {
    this.loadUsers();
  }

  // Keep the filtering inside the component for now. Once the admin API exists,
  // this is the first place that should move to server-side querying.
  filteredUsers(): DashboardUserRecord[] {
    const query = this.searchTerm.trim().toLowerCase();
    if (!query) {
      return this.users();
    }

    return this.users().filter((user) =>
      [user.name, user.email, user.role].some((value) => value.toLowerCase().includes(query))
    );
  }

  paginatedUsers(): DashboardUserRecord[] {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredUsers().slice(start, start + this.pageSize());
  }

  totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredUsers().length / this.pageSize()));
  }

  rangeStart(): number {
    const total = this.filteredUsers().length;
    if (!total) {
      return 0;
    }

    return (this.currentPage() - 1) * this.pageSize() + 1;
  }

  rangeEnd(): number {
    return Math.min(this.currentPage() * this.pageSize(), this.filteredUsers().length);
  }

  profileName(): string {
    return this.currentUser()?.name || 'Admin User';
  }

  profileInitials(): string {
    return this.profileName()
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'A';
  }

  profileAvatar(): string | null {
    return resolveAvatarUrl(this.currentUser()?.avatar);
  }

  @HostListener('document:click', ['$event'])
  handleClick(event: Event): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.profile')) {
      this.profileOpen.set(false);
    }
  }

  setActiveNav(nav: DashboardNav): void {
    this.activeNav.set(nav);
    this.sidebarOpen.set(false);
    if (nav === 'users' && !this.users().length && !this.usersLoading()) {
      this.loadUsers();
    }
  }

  toggleSidebar(): void {
    this.sidebarOpen.update((value) => !value);
  }

  toggleSidebarCollapse(): void {
    this.sidebarCollapsed.update((value) => !value);
  }

  toggleProfile(): void {
    this.profileOpen.update((value) => !value);
  }

  updateSearchTerm(value: string): void {
    this.searchTerm = value;
    this.currentPage.set(1);
  }

  previousPage(): void {
    this.currentPage.update((page) => Math.max(1, page - 1));
  }

  nextPage(): void {
    this.currentPage.update((page) => Math.min(this.totalPages(), page + 1));
  }

  updatePageSize(value: number): void {
    this.pageSize.set(value);
    this.currentPage.set(1);
  }

  isEditingCurrentUser(): boolean {
    const editing = this.editingUser();
    const current = this.currentUser();
    return !!editing && !!current && editing.email.toLowerCase() === current.email.toLowerCase();
  }

  goToChat(): void {
    this.profileOpen.set(false);
    this.router.navigate(['/chat']);
  }

  goToLanding(): void {
    this.profileOpen.set(false);
    this.router.navigate(['/']);
  }

  signOut(): void {
    this.profileOpen.set(false);
    this.appState.clearCurrentUser();
    this.router.navigate(['/']);
  }

  sectionTitle(): string {
    switch (this.activeNav()) {
      case 'history':
        return 'History';
      case 'blogs':
        return 'Blogs';
      case 'scheduled-demos':
        return 'Scheduled Demos';
      default:
        return 'Manage Users';
    }
  }

  formatJoinedDate(user: DashboardUserRecord): string {
    return new Date(user.createdAt).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  loadUsers(): void {
    this.usersLoading.set(true);

    this.usersApi.listUsers().subscribe({
      next: (response) => {
        this.users.set(
          response.data.result.users.map((user) => this.mapAdminUser(user))
        );
        this.currentPage.set(1);
        this.usersLoading.set(false);
      },
      error: () => {
        this.showToast('error', 'Unable to load users right now.');
        this.usersLoading.set(false);
      }
    });
  }

  exportUsers(): void {
    this.usersApi.exportUsers().subscribe({
      next: (response) => {
        const header = ['Name', 'Email', 'Role', 'Joined'];
        const rows = response.data.result.map((user) => [
          user.fullName || user.name || user.email.split('@')[0] || 'User',
          user.email,
          (user.role || 'User').toString(),
          new Date(user.createdAt || new Date().toISOString()).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
          })
        ]);

        const csv = [header, ...rows]
          .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
          .join('\n');

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'renew-users.csv';
        link.click();
        URL.revokeObjectURL(url);
      },
      error: () => {
        this.showToast('error', 'Unable to export users right now.');
      }
    });
  }

  verifyUser(id: string): void {
    const user = this.users().find((entry) => entry.id === id);

    this.usersApi.verifyUser(id).subscribe({
      next: () => {
        this.users.update((list) =>
          list.map((user) => (user.id === id ? { ...user, isVerified: true } : user))
        );
        this.showToast('success', `Verified ${user?.email || 'the selected user'}.`);
      },
      error: () => {
        this.showToast('error', 'Unable to verify this user right now.');
      }
    });
  }

  removeUser(id: string): void {
    this.usersApi.deleteUser(id).subscribe({
      next: () => {
        this.users.update((list) => list.filter((user) => user.id !== id));
        this.currentPage.update((page) => Math.min(page, this.totalPages()));
        this.showToast('success', 'User deleted successfully.');
      },
      error: () => {
        this.showToast('error', 'Unable to delete this user right now.');
      }
    });
  }

  openEditUser(id: string): void {
    this.editingUser.set(this.users().find((entry) => entry.id === id) ?? null);
  }

  closeEditUser(): void {
    if (this.updatingUser()) {
      return;
    }

    this.editingUser.set(null);
  }

  saveEditedUser(payload: DashboardEditUserPayload): void {
    const editing = this.editingUser();
    if (!editing) {
      return;
    }

    this.updatingUser.set(true);

    this.usersApi.updateUser(editing.id, payload).subscribe({
      next: (response) => {
        const updatedUser = this.mapAdminUser(response.data.user);
        this.users.update((list) =>
          list.map((user) => (user.id === editing.id ? updatedUser : user))
        );
        this.appState.syncUserFromApi(response.data.user);
        this.showToast('success', `Updated ${updatedUser.name}.`);
        this.updatingUser.set(false);
        this.editingUser.set(null);
      },
      error: (error) => {
        const message = typeof error?.error?.message === 'string' && error.error.message.trim()
          ? error.error.message.trim()
          : 'Unable to update this user right now.';
        this.showToast('error', message);
        this.updatingUser.set(false);
      }
    });
  }

  private showToast(kind: ToastMessage['kind'], text: string): void {
    const id = `toast:${Date.now()}-${Math.random().toString(16).slice(2)}`;
    this.toasts.update((list) => [...list, { id, kind, text }]);

    window.setTimeout(() => {
      this.toasts.update((list) => list.filter((toast) => toast.id !== id));
    }, 2800);
  }

  private mapAdminUser(user: ApiUser): DashboardUserRecord {
    return {
      id: user._id || user.id || globalThis.crypto.randomUUID(),
      name: user.fullName || user.name || user.email.split('@')[0] || 'User',
      email: user.email,
      role: (user.role || 'User').toLowerCase() === 'admin' ? 'admin' : 'user',
      mode: (user.mode || 'Free').toString().toLowerCase() === 'premium' ? 'premium' : 'free',
      avatar: resolveAvatarUrl(user.avatar),
      isVerified: !!user.isVerified,
      createdAt: user.createdAt || new Date().toISOString(),
      updatedAt: user.updatedAt || user.createdAt || new Date().toISOString(),
      // Backend list does not currently return approval metadata.
      isApproved: true
    };
  }
}
