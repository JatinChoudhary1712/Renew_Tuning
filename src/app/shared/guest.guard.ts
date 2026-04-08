import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AppStateService } from './app-state.service';

// Keeps signed-in users out of the sign-in screen.
export const guestGuard: CanActivateFn = () => {
  const appState = inject(AppStateService);
  const router = inject(Router);

  if (!appState.currentUser()) {
    return true;
  }

  return router.createUrlTree(['/chat']);
};
