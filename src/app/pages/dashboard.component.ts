import { Component, HostListener, OnInit, inject, signal } from '@angular/core';
import { AppStateService } from '../shared/app-state.service';
import { DashboardEditUserModalComponent, DashboardEditUserPayload } from './dashboard/dashboard-edit-user-modal.component';
import { DashboardManageQuotaModalComponent, DashboardQuotaPayload } from './dashboard/dashboard-manage-quota-modal.component';
import { DashboardSidebarComponent } from './dashboard/dashboard-sidebar.component';
import { DashboardTopbarComponent } from './dashboard/dashboard-topbar.component';
import { DashboardUsersSectionComponent } from './dashboard/dashboard-users-section.component';
import { DashboardNav, DashboardUserRecord } from './dashboard/dashboard.models';
import { NgIf, NgSwitch, NgSwitchCase, NgSwitchDefault } from '@angular/common';
import { Router } from '@angular/router';
import { UsersApiService } from '../shared/api/users-api.service';
import { ApiQuota, ApiUser, UpdateUserRequest } from '../shared/api/types';
import { ChatToasterComponent } from './chat/chat-toaster.component';
import { ToastMessage } from './chat/chat.models';
import { resolveAvatarUrl } from '../shared/avatar.util';
import { QuotaApiService } from '../shared/api/quota-api.service';
import { catchError, forkJoin, of } from 'rxjs';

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
    DashboardManageQuotaModalComponent,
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
          (navChange)="setActiveNav($event)"
          (brandClick)="goToChat()"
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
                  [totalItems]="totalItems()"
                  [rangeStart]="rangeStart()"
                  [rangeEnd]="rangeEnd()"
                  [pageSize]="pageSize()"
                  (searchTermChange)="updateSearchTerm($event)"
                  (export)="exportUsers()"
                  (edit)="openEditUser($event)"
                  (manageQuota)="openManageQuota($event)"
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

      <app-dashboard-manage-quota-modal
        *ngIf="managingQuotaUser()"
        [user]="managingQuotaUser()!"
        [saving]="savingQuota() || resettingQuota()"
        (cancel)="closeManageQuota()"
        (save)="saveQuotaForUser($event)"
        (reset)="resetQuotaForManagingUser()"
      />

      <app-chat-toaster [toasts]="toasts()" />

    </div>
  `
})
export class DashboardComponent implements OnInit {
  private readonly appState = inject(AppStateService);
  private readonly router = inject(Router);
  private readonly usersApi = inject(UsersApiService);
  private readonly quotaApi = inject(QuotaApiService);

  readonly currentUser = this.appState.currentUser;

  readonly activeNav = signal<DashboardNav>('users');
  readonly sidebarOpen = signal(false);
  readonly sidebarCollapsed = signal(false);
  readonly profileOpen = signal(false);
  readonly users = signal<DashboardUserRecord[]>([]);
  readonly usersLoading = signal(false);
  readonly toasts = signal<ToastMessage[]>([]);
  readonly editingUser = signal<DashboardUserRecord | null>(null);
  readonly managingQuotaUser = signal<DashboardUserRecord | null>(null);
  readonly updatingUser = signal(false);
  readonly savingQuota = signal(false);
  readonly resettingQuota = signal(false);
  readonly currentPage = signal(1);
  readonly pageSize = signal(10);
  readonly totalUsers = signal(0);
  readonly totalPagesFromApi = signal(1);
  readonly hasNextPage = signal(false);
  readonly hasPrevPage = signal(false);

  searchTerm = '';

  ngOnInit(): void {
    this.loadUsers();
  }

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
    return this.filteredUsers();
  }

  totalPages(): number {
    return Math.max(1, this.totalPagesFromApi());
  }

  totalItems(): number {
    const filteredCount = this.filteredUsers().length;
    return this.searchTerm.trim() ? filteredCount : this.totalUsers();
  }

  rangeStart(): number {
    const visibleCount = this.filteredUsers().length;
    if (!visibleCount) {
      return 0;
    }

    if (this.searchTerm.trim()) {
      return 1;
    }

    return (this.currentPage() - 1) * this.pageSize() + 1;
  }

  rangeEnd(): number {
    const visibleCount = this.filteredUsers().length;
    if (!visibleCount) {
      return 0;
    }

    if (this.searchTerm.trim()) {
      return visibleCount;
    }

    return Math.min(this.rangeStart() + visibleCount - 1, this.totalUsers());
  }

  profileName(): string {
    return this.currentUser()?.name || 'Admin User';
  }

  profileInitials(): string {
    return this.profileName().trim().charAt(0).toUpperCase() || 'A';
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
  }

  previousPage(): void {
    if (!this.hasPrevPage() || this.currentPage() <= 1) {
      return;
    }

    this.currentPage.update((page) => Math.max(1, page - 1));
    this.loadUsers();
  }

  nextPage(): void {
    if (!this.hasNextPage() || this.currentPage() >= this.totalPages()) {
      return;
    }

    this.currentPage.update((page) => Math.min(this.totalPages(), page + 1));
    this.loadUsers();
  }

  updatePageSize(value: number): void {
    if (value === this.pageSize()) {
      return;
    }

    this.pageSize.set(value);
    this.currentPage.set(1);
    this.loadUsers();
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

  loadUsers(options: { editingUserId?: string; quotaUserId?: string } = {}): void {
    this.usersLoading.set(true);
    const requestedPage = this.currentPage();
    const requestedLimit = this.pageSize();

    forkJoin({
      users: this.usersApi.listUsers(requestedPage, requestedLimit),
      quotas: this.quotaApi.listAllQuotas().pipe(catchError(() => of([] as ApiQuota[])))
    }).subscribe({
      next: ({ users, quotas }) => {
        const pageResult = users.data.result;
        const quotasByUserId = new Map(quotas.map((quota) => [quota.userId, quota] as const));
        const mappedUsers = pageResult.users.map((user) =>
          this.mapAdminUser(
            user,
            (user._id || user.id) ? quotasByUserId.get(user._id || user.id || '') ?? null : null
          )
        );

        this.users.set(mappedUsers);
        this.totalUsers.set(pageResult.total ?? mappedUsers.length);
        this.totalPagesFromApi.set(
          Math.max(
            1,
            pageResult.totalPages ??
              Math.ceil((pageResult.total ?? mappedUsers.length) / (pageResult.limit ?? requestedLimit))
          )
        );
        this.currentPage.set(pageResult.page ?? requestedPage);
        this.pageSize.set(pageResult.limit ?? requestedLimit);
        this.hasNextPage.set(!!pageResult.hasNextPage);
        this.hasPrevPage.set(!!pageResult.hasPrevPage);

        if (options.editingUserId) {
          this.editingUser.set(mappedUsers.find((user) => user.id === options.editingUserId) ?? null);
        }

        if (options.quotaUserId) {
          this.managingQuotaUser.set(mappedUsers.find((user) => user.id === options.quotaUserId) ?? null);
        }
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
        this.showToast('success', 'User deleted successfully.');
        if (this.users().length === 1 && this.currentPage() > 1) {
          this.currentPage.update((page) => Math.max(1, page - 1));
        }
        this.loadUsers();
      },
      error: () => {
        this.showToast('error', 'Unable to delete this user right now.');
      }
    });
  }

  openEditUser(id: string): void {
    this.editingUser.set(this.users().find((entry) => entry.id === id) ?? null);
  }

  openManageQuota(id: string): void {
    this.managingQuotaUser.set(this.users().find((entry) => entry.id === id) ?? null);
  }

  closeEditUser(): void {
    if (this.updatingUser()) {
      return;
    }

    this.editingUser.set(null);
  }

  closeManageQuota(): void {
    if (this.savingQuota() || this.resettingQuota()) {
      return;
    }

    this.managingQuotaUser.set(null);
  }

  saveEditedUser(payload: DashboardEditUserPayload): void {
    const editing = this.editingUser();
    if (!editing) {
      return;
    }

    const userPayload = this.extractUserPayload(payload);
    if (!Object.keys(userPayload).length) {
      return;
    }

    this.updatingUser.set(true);

    this.usersApi.updateUser(editing.id, userPayload).subscribe({
      next: (user) => {
        this.appState.syncUserFromApi(user.data.user);
        this.showToast('success', `Updated ${user.data.user.fullName || user.data.user.name || editing.name}.`);
        this.updatingUser.set(false);
        this.editingUser.set(null);
        this.loadUsers();
      },
      error: (error) => {
        this.showToast('error', this.extractErrorMessage(error, 'Unable to update this user right now.'));
        this.updatingUser.set(false);
      }
    });
  }

  saveQuotaForUser(payload: DashboardQuotaPayload): void {
    const user = this.managingQuotaUser();
    if (!user) {
      return;
    }

    this.savingQuota.set(true);

    const request = user.quotaId
      ? this.quotaApi.updateQuota({ userId: user.id, limit: payload.limit, ...(payload.note ? { note: payload.note } : {}) })
      : this.quotaApi.createQuota({ userId: user.id, limit: payload.limit, ...(payload.note ? { note: payload.note } : {}) });

    request.subscribe({
      next: (response) => {
        const updatedQuota = this.mergeQuotaResponse(user, response.data.quota, {
          limit: payload.limit,
          note: payload.note
        });
        this.showToast('success', `${user.quotaId ? 'Updated' : 'Created'} quota for ${user.name}.`);
        this.savingQuota.set(false);
        this.managingQuotaUser.set(null);
        this.loadUsers();
      },
      error: (error) => {
        this.showToast('error', this.extractErrorMessage(error, 'Unable to save quota right now.'));
        this.savingQuota.set(false);
      }
    });
  }

  resetQuotaForManagingUser(): void {
    const user = this.managingQuotaUser();
    if (!user || user.quotaLimit === null || user.quotaLimit === undefined) {
      return;
    }

    this.resettingQuota.set(true);

    this.quotaApi.resetQuota(user.id).subscribe({
      next: (response) => {
        const updatedQuota = this.mergeQuotaResponse(user, response.data.quota, {
          limit: user.quotaLimit,
          note: user.quotaNote ?? undefined,
          usedCount: 0
        });
        this.showToast('success', `Reset quota usage for ${user.name}.`);
        this.resettingQuota.set(false);
        this.managingQuotaUser.set(null);
        this.loadUsers();
      },
      error: (error) => {
        this.showToast('error', this.extractErrorMessage(error, 'Unable to reset quota right now.'));
        this.resettingQuota.set(false);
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

  private extractUserPayload(payload: DashboardEditUserPayload): UpdateUserRequest {
    const nextPayload: UpdateUserRequest = {};

    if (payload.fullName) {
      nextPayload.fullName = payload.fullName;
    }

    if (payload.avatar?.url?.trim()) {
      nextPayload.avatar = {
        url: payload.avatar.url.trim()
      };
    }

    if (payload.role) {
      nextPayload.role = payload.role;
    }

    if (payload.mode) {
      nextPayload.mode = payload.mode;
    }

    return nextPayload;
  }

  private toApiUser(user: DashboardUserRecord): ApiUser {
    return {
      _id: user.id,
      email: user.email,
      fullName: user.name,
      avatar: user.avatar ? { url: user.avatar } : null,
      role: user.role === 'admin' ? 'Admin' : 'User',
      mode: user.mode === 'premium' ? 'Premium' : 'Free',
      isVerified: user.isVerified,
      isApproved: user.isApproved,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    };
  }

  private toApiQuota(user: DashboardUserRecord): ApiQuota | null {
    if (user.quotaLimit === null || user.quotaLimit === undefined) {
      return null;
    }

    return {
      _id: user.quotaId || `quota:${user.id}`,
      userId: user.id,
      limit: user.quotaLimit,
      usedCount: user.quotaUsedCount ?? 0,
      isActive: user.quotaIsActive ?? true,
      note: user.quotaNote ?? null,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    };
  }

  private mergeQuotaResponse(
    user: DashboardUserRecord,
    quota: ApiQuota | null | undefined,
    fallback?: { limit?: number | null; note?: string; usedCount?: number }
  ): ApiQuota | null {
    if (quota) {
      return quota;
    }

    const existing = this.toApiQuota(user);
    const nextLimit = fallback?.limit ?? existing?.limit ?? null;
    if (nextLimit === null || nextLimit === undefined) {
      return existing;
    }

    return {
      _id: existing?._id || `quota:${user.id}`,
      userId: user.id,
      limit: nextLimit,
      usedCount: fallback?.usedCount ?? existing?.usedCount ?? 0,
      isActive: existing?.isActive ?? true,
      note: fallback?.note ?? existing?.note ?? null,
      createdAt: existing?.createdAt || user.createdAt,
      updatedAt: new Date().toISOString()
    };
  }

  private extractErrorMessage(error: unknown, fallback: string): string {
    const message = (error as { error?: { message?: unknown } })?.error?.message;
    return typeof message === 'string' && message.trim() ? message.trim() : fallback;
  }

  private mapAdminUser(user: ApiUser, quota: ApiQuota | null = null): DashboardUserRecord {
    return {
      id: user._id || user.id || globalThis.crypto.randomUUID(),
      name: user.fullName || user.name || user.email.split('@')[0] || 'User',
      email: user.email,
      role: (user.role || 'User').toLowerCase() === 'admin' ? 'admin' : 'user',
      mode: (user.mode || 'Free').toString().toLowerCase() === 'premium' ? 'premium' : 'free',
      avatar: resolveAvatarUrl(user.avatar),
      quotaId: quota?._id ?? null,
      quotaLimit: quota?.limit ?? null,
      quotaUsedCount: quota?.usedCount ?? null,
      quotaIsActive: quota?.isActive ?? null,
      quotaNote: quota?.note ?? null,
      isVerified: !!user.isVerified,
      createdAt: user.createdAt || new Date().toISOString(),
      updatedAt: user.updatedAt || user.createdAt || new Date().toISOString(),
      // Backend list does not currently return approval metadata.
      isApproved: true
    };
  }
}
