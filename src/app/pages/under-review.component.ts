import { Component } from '@angular/core';
import { LucideAngularModule, CircleAlert } from 'lucide-angular';

@Component({
  standalone: true,
  selector: 'app-under-review',
  imports: [LucideAngularModule],
  template: `
    <div class="flex min-h-screen items-center justify-center bg-[var(--background)] px-4 py-10 text-slate-900">
      <div class="w-full max-w-2xl text-center">
        <div class="mx-auto mb-5 inline-flex h-16 w-16 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]">
          <lucide-icon [img]="alertIcon" [size]="30" />
        </div>
        <h1 class="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Under Review!</h1>
        <p class="mx-auto mt-5 max-w-xl text-lg leading-8 text-slate-700">
          Your account is under review. Our admin team will verify your details shortly.
          Once approved, you'll receive an email with a verification link.
        </p>
        <p class="mt-6 text-base text-slate-500">
          Please check your inbox or spam folder for updates.
        </p>
      </div>
    </div>
  `
})
export class UnderReviewComponent {
  readonly alertIcon = CircleAlert;
}
