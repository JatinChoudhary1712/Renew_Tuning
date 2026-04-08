import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthApiService } from '../shared/api/auth-api.service';
import { AppStateService } from '../shared/app-state.service';

@Component({
  standalone: true,
  selector: 'app-verify-email',
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <div class="flex min-h-screen items-center justify-center bg-gradient-to-b from-slate-50 to-[#76ba43]/10 p-4">
      <div class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-lg">
        <div class="mb-5 text-center">
          <div class="mx-auto mb-3 inline-flex h-16 w-28 items-center justify-center">
            <img src="https://dg4e57nn4fnta.cloudfront.net/logos/ReNew.svg" alt="ReNew Global" class="h-10 w-full object-contain" />
          </div>
          <h2 class="text-2xl font-bold">Verify your account</h2>
          <p class="mt-1 text-sm text-slate-500">Set your password to activate the account from your email link.</p>
        </div>

        <div *ngIf="!token()" class="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Verification token is missing. Open the verification link from your email again.
        </div>

        <form [formGroup]="form" (ngSubmit)="verify()" class="space-y-4">
          <div>
            <div class="mb-1 flex items-center justify-between">
              <label class="block text-sm font-medium text-slate-700">Password</label>
              <button class="text-xs font-medium text-[#00A165]" type="button" (click)="togglePassword()">
                {{ showPassword() ? 'Hide' : 'Show' }}
              </button>
            </div>
            <input
              class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#006638] focus:outline-none focus:ring-2 focus:ring-[#76ba43]/25"
              [type]="showPassword() ? 'text' : 'password'"
              formControlName="password"
            />
            <p class="mt-1 text-xs text-red-600" *ngIf="password?.touched && password?.invalid">Password is required</p>
          </div>

          <div>
            <label class="mb-1 block text-sm font-medium text-slate-700">Confirm password</label>
            <input
              class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#006638] focus:outline-none focus:ring-2 focus:ring-[#76ba43]/25"
              [type]="showPassword() ? 'text' : 'password'"
              formControlName="confirmPassword"
            />
            <p class="mt-1 text-xs text-red-600" *ngIf="confirmPassword?.touched && confirmPassword?.invalid">Confirm password is required</p>
            <p class="mt-1 text-xs text-red-600" *ngIf="passwordMismatch()">Passwords do not match</p>
          </div>

          <div *ngIf="errorMessage()" class="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {{ errorMessage() }}
          </div>

          <div *ngIf="successMessage()" class="rounded-xl border border-[#76ba43]/35 bg-[#76ba43]/10 px-3 py-2 text-sm text-[#006638]">
            {{ successMessage() }}
          </div>

          <button
            class="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-[#73BF44] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
            [disabled]="loading() || !token()"
          >
            <span *ngIf="!loading()">Verify email</span>
            <span *ngIf="loading()">Verifying...</span>
          </button>
        </form>

        <p class="mt-5 text-center text-sm text-slate-500">
          Already verified?
          <a routerLink="/signin" class="font-semibold text-[#00A165] hover:text-[#008654]">Sign in</a>
        </p>
      </div>
    </div>
  `
})
export class VerifyEmailComponent {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly authApi = inject(AuthApiService);
  private readonly appState = inject(AppStateService);
  private readonly router = inject(Router);

  readonly token = computed(() => this.route.snapshot.queryParamMap.get('token') ?? '');
  readonly form = this.fb.group({
    password: ['', Validators.required],
    confirmPassword: ['', Validators.required]
  });

  readonly showPassword = signal(false);
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');
  readonly passwordMismatch = computed(() => {
    const password = this.form.value.password ?? '';
    const confirmPassword = this.form.value.confirmPassword ?? '';
    return !!password && !!confirmPassword && password !== confirmPassword;
  });

  get password() {
    return this.form.get('password');
  }

  get confirmPassword() {
    return this.form.get('confirmPassword');
  }

  togglePassword(): void {
    this.showPassword.update((value) => !value);
  }

  verify(): void {
    if (this.form.invalid || this.passwordMismatch() || !this.token()) {
      this.form.markAllAsTouched();
      return;
    }

    const password = this.form.value.password!;
    this.loading.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    this.authApi.verifyEmail({
      token: this.token(),
      password,
      confirmPassword: this.form.value.confirmPassword!
    }).subscribe({
      next: (response) => {
        const email = response.data?.user?.email?.trim().toLowerCase();
        if (!email) {
          this.loading.set(false);
          this.errorMessage.set('Account verified, but automatic sign-in is unavailable. Redirecting to sign in.');
          window.setTimeout(() => this.router.navigate(['/signin']), 1400);
          return;
        }

        this.authApi.signIn({
          email,
          password
        }).subscribe({
          next: (loginResponse) => {
            this.loading.set(false);
            this.appState.setAuthenticatedUser(loginResponse.data.user, loginResponse.data.token);
            this.router.navigate(['/chat']);
          },
          error: () => {
            this.loading.set(false);
            this.errorMessage.set('Account verified. Please sign in with your new password.');
            window.setTimeout(() => this.router.navigate(['/signin']), 1400);
          }
        });
      },
      error: (error) => {
        this.loading.set(false);
        this.errorMessage.set(error?.error?.message || 'Failed to verify email.');
      }
    });
  }
}
