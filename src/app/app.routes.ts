import { Routes } from '@angular/router';
import { LandingComponent } from './pages/landing.component';
import { ChatComponent } from './pages/chat/chat.component';
import { SignInComponent } from './pages/sign-in.component';
import { RegisterComponent } from './pages/register.component';
import { VerifyEmailComponent } from './pages/verify-email.component';
import { UnderReviewComponent } from './pages/under-review.component';
import { DashboardComponent } from './pages/dashboard.component';
import { authGuard } from './shared/auth.guard';
import { adminGuard } from './shared/admin.guard';
import { guestGuard } from './shared/guest.guard';

// Central route table for the app.
export const routes: Routes = [
  // Marketing/entry experience.
  { path: '', component: LandingComponent, canActivate: [guestGuard] },
  // Primary assistant workspace.
  { path: 'chat', component: ChatComponent, canActivate: [authGuard] },
  // Internal admin shell. Only the users section is live right now.
  { path: 'dashboard', component: DashboardComponent, canActivate: [authGuard, adminGuard] },
  // Basic sign-in screen (currently mock auth flow).
  { path: 'signin', component: SignInComponent, canActivate: [guestGuard] },
  { path: 'register', component: RegisterComponent, canActivate: [guestGuard] },
  { path: 'under-review', component: UnderReviewComponent, canActivate: [guestGuard] },
  { path: 'verify-email', component: VerifyEmailComponent, canActivate: [guestGuard] },
  { path: 'auth/create-password', component: VerifyEmailComponent, canActivate: [guestGuard] },
];
