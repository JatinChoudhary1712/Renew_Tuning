import { Component, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AppStateService } from '../shared/app-state.service';
import { Leaf, LucideAngularModule } from 'lucide-angular';
import { AuthApiService } from '../shared/api/auth-api.service';

@Component({
  standalone: true,
  selector: 'app-sign-in',
  imports: [ReactiveFormsModule, CommonModule, RouterLink, LucideAngularModule],
  template: `
    <div class="flex min-h-screen items-center justify-center bg-gradient-to-b from-slate-50 to-emerald-50 p-4">
      <div class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-lg" [class.animate-pulse]="loading()">
        <div class="mb-5 text-center">
          <div class="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <lucide-icon [img]="leafIcon" [size]="22" />
          </div>
          <h2 class="text-2xl font-bold">Renew Global</h2>
          <p class="mt-1 text-sm text-slate-500">Sign in to continue</p>
        </div>

        <form [formGroup]="form" (ngSubmit)="login()" class="space-y-4">
          <div>
            <label class="mb-1 block text-sm font-medium text-slate-700">Email</label>
            <input class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200" type="email" formControlName="email" />
            <p class="mt-1 text-xs text-red-600" *ngIf="email?.touched && email?.errors?.['required']">Email is required</p>
            <p class="mt-1 text-xs text-red-600" *ngIf="email?.touched && email?.errors?.['email']">Enter a valid email</p>
          </div>

          <div>
            <div class="mb-1 flex items-center justify-between">
              <label class="block text-sm font-medium text-slate-700">Password</label>
              <button class="text-xs font-medium text-emerald-700" type="button" (click)="togglePassword()">{{ showPassword() ? 'Hide' : 'Show' }}</button>
            </div>
            <input class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200" [type]="showPassword() ? 'text' : 'password'" formControlName="password" />
            <p class="mt-1 text-xs text-red-600" *ngIf="password?.touched && password?.invalid">Password is required</p>
          </div>

          <div *ngIf="errorMessage()" class="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {{ errorMessage() }}
          </div>

          <button class="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60" [disabled]="loading()">
            <span *ngIf="!loading()">Sign In</span>
            <span *ngIf="loading()">Signing in...</span>
          </button>
        </form>

        <p class="mt-5 text-center text-sm text-slate-500">
          New here?
          <a routerLink="/register" class="font-semibold text-emerald-700 hover:text-emerald-800">Register</a>
        </p>
      </div>
    </div>
  `
})
export class SignInComponent {
  readonly leafIcon = Leaf;
  // Reactive form containing login credentials.
  form: any;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private appState: AppStateService,
    private authApi: AuthApiService
  ) {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required]
    });
  }

  showPassword = signal(false);
  loading = signal(false);
  errorMessage = signal('');

  get email() {
    return this.form.get('email');
  }

  get password() {
    return this.form.get('password');
  }

  togglePassword(): void {
    this.showPassword.update((v) => !v);
  }

  // Real login flow backed by the auth API.
  login(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');

    this.authApi.signIn({
      email: this.form.value.email.trim().toLowerCase(),
      password: this.form.value.password
    }).subscribe({
      next: (response) => {
        this.loading.set(false);
        this.appState.setAuthenticatedUser(response.data.user, response.data.token);
        this.router.navigate(['/']);
      },
      error: (error) => {
        this.loading.set(false);
        this.errorMessage.set(error?.error?.message || 'Failed to sign in.');
      }
    });
  }
}
