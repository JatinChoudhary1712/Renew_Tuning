import { Routes } from '@angular/router';
import { LandingComponent } from './pages/landing.component';
import { ChatComponent } from './pages/chat/chat.component';
import { SignInComponent } from './pages/sign-in.component';
import { RegisterComponent } from './pages/register.component';
import { VerifyEmailComponent } from './pages/verify-email.component';
import { authGuard } from './shared/auth.guard';
import { guestGuard } from './shared/guest.guard';

// Central route table for the app.
export const routes: Routes = [
  // Marketing/entry experience.
  { path: '', component: LandingComponent },
  // Primary assistant workspace.
  { path: 'chat', component: ChatComponent, canActivate: [authGuard] },
  // Internal user management page is disabled until dashboard work resumes.
  // { path: 'dashboard', component: DashboardComponent, canActivate: [authGuard] },
  // Basic sign-in screen (currently mock auth flow).
  { path: 'signin', component: SignInComponent, canActivate: [guestGuard] },
  { path: 'register', component: RegisterComponent, canActivate: [guestGuard] },
  { path: 'verify-email', component: VerifyEmailComponent, canActivate: [guestGuard] },
  { path: 'auth/create-password', component: VerifyEmailComponent, canActivate: [guestGuard] },
];
