import { Component, inject, signal } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AppStateService, AppUser } from '../shared/app-state.service';
import { Leaf, LucideAngularModule } from 'lucide-angular';

@Component({
  standalone: true,
  selector: 'app-dashboard',
  imports: [NgFor, NgIf, FormsModule, LucideAngularModule],
  template: `
    <div class="min-h-screen bg-[oklch(0.98_0.005_145)]">
      <header class="sticky top-0 z-10 border-b border-[oklch(0.90_0.03_148)] bg-[oklch(0.98_0.005_145)]/95 backdrop-blur">
        <div class="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div class="flex items-center gap-3">
            <a class="text-sm text-[oklch(0.48_0.04_150)] hover:text-[oklch(0.18_0.03_150)]" href="/chat">← Back to chat</a>
            <div class="hidden h-5 w-px bg-[oklch(0.90_0.03_148)] sm:block"></div>
            <div class="flex items-center gap-2">
              <div class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[oklch(0.45_0.14_152)] text-[oklch(0.98_0.005_145)]">
                <lucide-icon [img]="leafIcon" [size]="16" />
              </div>
              <span class="text-sm font-semibold text-[oklch(0.18_0.03_150)]">Renew Global</span>
            </div>
          </div>
        </div>
      </header>

      <main class="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <div class="mb-5 flex items-center justify-between gap-3">
          <div>
            <h1 class="text-2xl font-bold text-[oklch(0.18_0.03_150)]">Users Dashboard</h1>
            <p class="text-sm text-[oklch(0.48_0.04_150)]">Manage users, approvals, and monthly message limits</p>
          </div>
          <button
            class="rounded-lg bg-[oklch(0.45_0.14_152)] px-4 py-2 text-sm font-semibold text-[oklch(0.98_0.005_145)] hover:brightness-95"
            (click)="openModal()"
          >
            + Add User
          </button>
        </div>

        <div class="overflow-x-auto rounded-xl border border-[oklch(0.90_0.03_148)] bg-white">
          <table class="min-w-[760px] w-full text-sm">
            <thead class="bg-[oklch(0.94_0.02_148)] text-[oklch(0.48_0.04_150)]">
              <tr>
                <th class="px-4 py-3 text-left font-semibold">User</th>
                <th class="px-4 py-3 text-left font-semibold">Role</th>
                <th class="px-4 py-3 text-left font-semibold">Status</th>
                <th class="px-4 py-3 text-center font-semibold">Monthly Limit</th>
                <th class="px-4 py-3 text-center font-semibold">Used</th>
                <th class="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr class="border-t border-[oklch(0.90_0.03_148)]" *ngFor="let user of users()">
                <td class="px-4 py-3">
                  <div class="min-w-0">
                    <p class="truncate font-medium text-[oklch(0.18_0.03_150)]">{{ user.name }}</p>
                    <p class="truncate text-xs text-[oklch(0.48_0.04_150)]">{{ user.email }}</p>
                  </div>
                </td>

                <td class="px-4 py-3">
                  <button
                    class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
                    [class.bg-[oklch(0.94_0.02_148)]]="user.role === 'admin'"
                    [class.text-[oklch(0.45_0.14_152)]]="user.role === 'admin'"
                    [class.bg-[oklch(0.93_0.03_150)]]="user.role !== 'admin'"
                    [class.text-[oklch(0.25_0.06_150)]]="user.role !== 'admin'"
                    (click)="toggleRole(user.id)"
                    title="Toggle role"
                  >
                    {{ user.role === 'admin' ? 'Admin' : 'User' }}
                  </button>
                </td>

                <td class="px-4 py-3">
                  <span
                    class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
                    [class.bg-emerald-100]="user.isApproved"
                    [class.text-emerald-700]="user.isApproved"
                    [class.bg-amber-100]="!user.isApproved"
                    [class.text-amber-700]="!user.isApproved"
                  >
                    {{ user.isApproved ? 'Approved' : 'Pending' }}
                  </span>
                </td>

                <td class="px-4 py-3 text-center">
                  <div class="inline-flex items-center gap-1">
                    <ng-container *ngIf="editingLimitUserId() !== user.id; else editLimitTpl">
                      <button
                        class="inline-flex items-center gap-1 text-sm text-[oklch(0.18_0.03_150)] hover:text-[oklch(0.45_0.14_152)]"
                        (click)="startEditLimit(user.id, user.monthlyLimit)"
                      >
                        {{ user.monthlyLimit }}
                        <span class="text-xs text-[oklch(0.48_0.04_150)]">✎</span>
                      </button>
                    </ng-container>
                    <ng-template #editLimitTpl>
                      <input
                        class="h-7 w-20 rounded-md border border-[oklch(0.90_0.03_148)] px-2 text-center text-xs focus:border-[oklch(0.45_0.14_152)] focus:outline-none"
                        type="number"
                        min="0"
                        [(ngModel)]="editingLimitValue"
                        (keydown.enter)="saveLimit(user.id)"
                        (keydown.escape)="cancelEditLimit()"
                      />
                      <button class="rounded p-1 text-[oklch(0.45_0.14_152)] hover:bg-[oklch(0.94_0.02_148)]" (click)="saveLimit(user.id)">✓</button>
                    </ng-template>
                  </div>
                </td>

                <td class="px-4 py-3 text-center text-[oklch(0.48_0.04_150)]">{{ user.usedThisMonth }}</td>

                <td class="px-4 py-3 text-right">
                  <button
                    class="text-xs font-semibold"
                    [class.text-red-600]="user.isApproved"
                    [class.hover:text-red-700]="user.isApproved"
                    [class.text-[oklch(0.45_0.14_152)]]="!user.isApproved"
                    [class.hover:text-[oklch(0.40_0.12_152)]]="!user.isApproved"
                    (click)="toggleApproval(user.id)"
                  >
                    {{ user.isApproved ? 'Revoke' : 'Approve' }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </main>

      <div class="fixed inset-0 z-30 flex items-center justify-center bg-black/35 p-4" *ngIf="modalOpen()" (click)="closeModal()">
        <div class="w-full max-w-md rounded-2xl border border-[oklch(0.90_0.03_148)] bg-white p-6 shadow-2xl" (click)="$event.stopPropagation()">
          <h3 class="text-lg font-semibold text-[oklch(0.18_0.03_150)]">Add New User</h3>
          <p class="mt-1 text-sm text-[oklch(0.48_0.04_150)]">Pre-create a user account and configure access defaults.</p>

          <div class="mt-4 space-y-3">
            <div>
              <label class="mb-1 block text-sm text-[oklch(0.48_0.04_150)]">Name</label>
              <input class="w-full rounded-lg border border-[oklch(0.90_0.03_148)] px-3 py-2 text-sm focus:border-[oklch(0.45_0.14_152)] focus:outline-none" [(ngModel)]="newUser.name" />
            </div>
            <div>
              <label class="mb-1 block text-sm text-[oklch(0.48_0.04_150)]">Email</label>
              <input class="w-full rounded-lg border border-[oklch(0.90_0.03_148)] px-3 py-2 text-sm focus:border-[oklch(0.45_0.14_152)] focus:outline-none" [(ngModel)]="newUser.email" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="mb-1 block text-sm text-[oklch(0.48_0.04_150)]">Role</label>
                <select class="w-full rounded-lg border border-[oklch(0.90_0.03_148)] px-3 py-2 text-sm focus:border-[oklch(0.45_0.14_152)] focus:outline-none" [(ngModel)]="newUser.role">
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div>
                <label class="mb-1 block text-sm text-[oklch(0.48_0.04_150)]">Monthly Limit</label>
                <input type="number" min="0" class="w-full rounded-lg border border-[oklch(0.90_0.03_148)] px-3 py-2 text-sm focus:border-[oklch(0.45_0.14_152)] focus:outline-none" [(ngModel)]="newUser.monthlyLimit" />
              </div>
            </div>
            <label class="mt-1 inline-flex items-center gap-2 rounded-lg border border-[oklch(0.90_0.03_148)] px-3 py-2 text-sm text-[oklch(0.18_0.03_150)]">
              <input type="checkbox" [(ngModel)]="newUser.isApproved" />
              Pre-approve this user
            </label>
          </div>

          <div class="mt-5 flex justify-end gap-2">
            <button class="rounded-lg border border-[oklch(0.90_0.03_148)] px-3 py-2 text-sm" (click)="closeModal()">Cancel</button>
            <button class="rounded-lg bg-[oklch(0.45_0.14_152)] px-3 py-2 text-sm font-semibold text-[oklch(0.98_0.005_145)] hover:brightness-95" (click)="addUser()">Add User</button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class DashboardComponent {
  readonly leafIcon = Leaf;
  private readonly appState = inject(AppStateService);

  users = this.appState.users;

  modalOpen = signal(false);
  editingLimitUserId = signal<number | null>(null);
  editingLimitValue = 0;

  newUser: Omit<AppUser, 'id' | 'usedThisMonth'> = {
    name: '',
    email: '',
    role: 'user',
    isApproved: true,
    monthlyLimit: 50
  };

  openModal(): void {
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
  }

  addUser(): void {
    if (!this.newUser.name.trim() || !this.newUser.email.trim()) {
      return;
    }

    this.appState.addUser({
      name: this.newUser.name.trim(),
      email: this.newUser.email.trim(),
      role: this.newUser.role,
      isApproved: this.newUser.isApproved,
      monthlyLimit: Math.max(0, Number(this.newUser.monthlyLimit) || 0)
    });

    this.newUser = {
      name: '',
      email: '',
      role: 'user',
      isApproved: true,
      monthlyLimit: 50
    };
    this.closeModal();
  }

  toggleApproval(id: number): void {
    this.appState.toggleApproval(id);
  }

  toggleRole(id: number): void {
    this.appState.toggleRole(id);
  }

  startEditLimit(id: number, currentLimit: number): void {
    this.editingLimitUserId.set(id);
    this.editingLimitValue = currentLimit;
  }

  cancelEditLimit(): void {
    this.editingLimitUserId.set(null);
  }

  saveLimit(id: number): void {
    const value = Number(this.editingLimitValue);
    if (Number.isNaN(value) || value < 0) {
      return;
    }

    this.appState.updateMonthlyLimit(id, value);
    this.editingLimitUserId.set(null);
  }
}
