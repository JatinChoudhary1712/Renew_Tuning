import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideAngularModule, Eye, EyeOff } from 'lucide-angular';
import { AuthApiService } from '../shared/api/auth-api.service';

@Component({
  standalone: true,
  selector: 'app-register',
  imports: [CommonModule, ReactiveFormsModule, RouterLink, LucideAngularModule],
  template: `
    <div class="relative flex min-h-screen items-center justify-center bg-gradient-to-b from-slate-50 to-[#76ba43]/10 p-4">
      <div class="absolute right-4 top-4 sm:right-6 sm:top-6">
        <img src="raise-logo-dark.svg" alt="RAISE" class="h-34 w-auto object-contain sm:h-8" />
      </div>
      <div class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-lg">
        <div class="mb-5 text-center">
          <div class="mx-auto mb-3 inline-flex h-16 w-28 items-center justify-center">
            <img src="https://dg4e57nn4fnta.cloudfront.net/logos/ReNew.svg" alt="ReNew Global" class="h-10 w-full object-contain" />
          </div>
          <h2 class="text-2xl font-bold">Create account</h2>
          <p class="mt-1 text-sm text-slate-500">Enter your name, email, and password to get started.</p>
        </div>

        <form [formGroup]="form" (ngSubmit)="register()" class="space-y-4">
          <div>
            <label class="mb-1 block text-sm font-medium text-slate-700">Full name</label>
            <input
              class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#006638] focus:outline-none focus:ring-2 focus:ring-[#76ba43]/25"
              type="text"
              formControlName="fullName"
            />
            <p class="mt-1 text-xs text-red-600" *ngIf="fullName?.touched && fullName?.invalid">Full name is required</p>
          </div>

          <div>
            <label class="mb-1 block text-sm font-medium text-slate-700">Email</label>
            <input
              class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#006638] focus:outline-none focus:ring-2 focus:ring-[#76ba43]/25"
              type="email"
              formControlName="email"
            />
            <p class="mt-1 text-xs text-red-600" *ngIf="email?.touched && email?.errors?.['required']">Email is required</p>
            <p class="mt-1 text-xs text-red-600" *ngIf="email?.touched && email?.errors?.['email']">Enter a valid email</p>
          </div>

          <div>
            <label class="mb-1 block text-sm font-medium text-slate-700">Password</label>
            <div class="relative">
              <input
                class="w-full rounded-xl border border-slate-300 px-3 py-2 pr-11 text-sm focus:border-[#006638] focus:outline-none focus:ring-2 focus:ring-[#76ba43]/25"
                [type]="showPassword() ? 'text' : 'password'"
                formControlName="password"
              />
              <button
                type="button"
                class="absolute inset-y-0 right-0 inline-flex w-10 items-center justify-center text-slate-400 hover:text-slate-600"
                (click)="togglePassword()"
                aria-label="Toggle password visibility"
              >
                <lucide-icon [img]="showPassword() ? eyeOffIcon : eyeIcon" [size]="16" />
              </button>
            </div>
            <p class="mt-1 text-xs text-red-600" *ngIf="password?.touched && password?.errors?.['required']">Password is required</p>
          </div>

          <div *ngIf="errorMessage()" class="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {{ errorMessage() }}
          </div>

          <div *ngIf="successMessage()" class="rounded-xl border border-[#76ba43]/35 bg-[#76ba43]/10 px-3 py-2 text-sm text-[#006638]">
            {{ successMessage() }}
          </div>

          <button
            class="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-[#73BF44] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
            [disabled]="loading()"
          >
            <span *ngIf="!loading()">Register</span>
            <span *ngIf="loading()">Submitting...</span>
          </button>
        </form>

        <p class="mt-5 text-center text-sm text-slate-500">
          Already have an account?
          <a routerLink="/signin" class="font-semibold text-[#00A165] hover:text-[#008654]">Sign in</a>
        </p>
      </div>
    </div>
  `
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authApi = inject(AuthApiService);
  private readonly router = inject(Router);

  readonly form = this.fb.group({
    fullName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');
  readonly showPassword = signal(false);
  readonly eyeIcon = Eye;
  readonly eyeOffIcon = EyeOff;

  get fullName() {
    return this.form.get('fullName');
  }

  get email() {
    return this.form.get('email');
  }

  get password() {
    return this.form.get('password');
  }

  togglePassword(): void {
    this.showPassword.update((value) => !value);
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
      email: this.form.value.email!.trim().toLowerCase(),
      password: this.form.value.password!
    }).subscribe({
      next: () => {
        this.loading.set(false);
        this.form.reset();
        void this.router.navigate(['/under-review']);
      },
      error: (error) => {
        this.loading.set(false);
        this.errorMessage.set(error?.error?.message || 'Failed to register user.');
      }
    });
  }
}
