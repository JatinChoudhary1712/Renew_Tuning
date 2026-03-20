import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AppUser } from '../../shared/app-state.service';

@Component({
  standalone: true,
  selector: 'app-dashboard-add-user-modal',
  imports: [NgIf, FormsModule],
  host: {
    class: 'contents'
  },
  template: `
    <div class="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/35 p-4" *ngIf="open" (click)="close.emit()">
      <div class="w-full max-w-md rounded-[28px] border border-slate-200 bg-white p-6 shadow-2xl" (click)="$event.stopPropagation()">
        <h3 class="text-xl font-semibold text-slate-900">Add new user</h3>
        <p class="mt-1 text-sm text-slate-500">Create a local dashboard record and configure access defaults.</p>

        <div class="mt-5 space-y-4">
          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-600">Name</label>
            <input
              class="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-900 focus:border-[#5c55d8] focus:outline-none"
              [ngModel]="model.name"
              (ngModelChange)="patch.emit({ name: $event })"
            />
          </div>

          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-600">Email</label>
            <input
              class="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-900 focus:border-[#5c55d8] focus:outline-none"
              [ngModel]="model.email"
              (ngModelChange)="patch.emit({ email: $event })"
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="mb-1.5 block text-sm font-medium text-slate-600">Role</label>
              <select
                class="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-900 focus:border-[#5c55d8] focus:outline-none"
                [ngModel]="model.role"
                (ngModelChange)="patch.emit({ role: $event })"
              >
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label class="mb-1.5 block text-sm font-medium text-slate-600">Monthly Limit</label>
              <input
                type="number"
                min="0"
                class="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-900 focus:border-[#5c55d8] focus:outline-none"
                [ngModel]="model.monthlyLimit"
                (ngModelChange)="patch.emit({ monthlyLimit: $event })"
              />
            </div>
          </div>

          <label class="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-700">
            <input
              type="checkbox"
              [ngModel]="model.isApproved"
              (ngModelChange)="patch.emit({ isApproved: $event })"
            />
            Approve this user immediately
          </label>
        </div>

        <div class="mt-6 flex justify-end gap-3">
          <button class="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900" (click)="close.emit()" type="button">
            Cancel
          </button>
          <button class="rounded-2xl bg-[#5c55d8] px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-95" (click)="submit.emit()" type="button">
            Add User
          </button>
        </div>
      </div>
    </div>
  `
})
export class DashboardAddUserModalComponent {
  @Input({ required: true }) open = false;
  @Input({ required: true }) model!: Omit<AppUser, 'id' | 'usedThisMonth'>;

  @Output() readonly close = new EventEmitter<void>();
  @Output() readonly submit = new EventEmitter<void>();
  @Output() readonly patch = new EventEmitter<Partial<Omit<AppUser, 'id' | 'usedThisMonth'>>>();
}
