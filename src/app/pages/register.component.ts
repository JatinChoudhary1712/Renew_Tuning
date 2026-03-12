import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Leaf, LucideAngularModule } from 'lucide-angular';
import { AuthApiService } from '../shared/api/auth-api.service';

@Component({
  standalone: true,
  selector: 'app-register',
  imports: [CommonModule, ReactiveFormsModule, RouterLink, LucideAngularModule],
  template: `
    <div class="flex min-h-screen items-center justify-center bg-gradient-to-b from-slate-50 to-emerald-50 p-4">
      <div class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-lg">
        <div class="mb-5 text-center">
          <div class="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <lucide-icon [img]="leafIcon" [size]="22" />
          </div>
          <h2 class="text-2xl font-bold">Create account</h2>
          <p class="mt-1 text-sm text-slate-500">Enter your name and work email to get started.</p>
        </div>

        <form [formGroup]="form" (ngSubmit)="register()" class="space-y-4">
          <div>
            <label class="mb-1 block text-sm font-medium text-slate-700">Full name</label>
            <input
              class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
              type="text"
              formControlName="fullName"
            />
            <p class="mt-1 text-xs text-red-600" *ngIf="fullName?.touched && fullName?.invalid">Full name is required</p>
          </div>

          <div>
            <label class="mb-1 block text-sm font-medium text-slate-700">Email</label>
            <input
              class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
              type="email"
              formControlName="email"
            />
            <p class="mt-1 text-xs text-red-600" *ngIf="email?.touched && email?.errors?.['required']">Email is required</p>
            <p class="mt-1 text-xs text-red-600" *ngIf="email?.touched && email?.errors?.['email']">Enter a valid email</p>
          </div>

          <div *ngIf="errorMessage()" class="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {{ errorMessage() }}
          </div>

          <div *ngIf="successMessage()" class="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            {{ successMessage() }}
          </div>

          <button
            class="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            [disabled]="loading()"
          >
            <span *ngIf="!loading()">Register</span>
            <span *ngIf="loading()">Submitting...</span>
          </button>
        </form>

        <p class="mt-5 text-center text-sm text-slate-500">
          Already have an account?
          <a routerLink="/signin" class="font-semibold text-emerald-700 hover:text-emerald-800">Sign in</a>
        </p>
      </div>
    </div>
  `
})
export class RegisterComponent {
  readonly leafIcon = Leaf;
  private readonly fb = inject(FormBuilder);
  private readonly authApi = inject(AuthApiService);
  private readonly router = inject(Router);

  readonly form = this.fb.group({
    fullName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]]
  });

  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');

  get fullName() {
    return this.form.get('fullName');
  }

  get email() {
    return this.form.get('email');
  }

  register(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    this.authApi.register({
      fullName: this.form.value.fullName!.trim(),
      email: this.form.value.email!.trim().toLowerCase()
    }).subscribe({
      next: (response) => {
        this.loading.set(false);
        this.successMessage.set(response.message || 'Registration request submitted. Check your email.');
        window.setTimeout(() => this.router.navigate(['/signin']), 1200);
      },
      error: (error) => {
        this.loading.set(false);
        this.errorMessage.set(error?.error?.message || 'Failed to register user.');
      }
    });
  }
}
