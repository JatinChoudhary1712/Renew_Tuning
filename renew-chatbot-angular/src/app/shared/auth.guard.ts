import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AppStateService } from './app-state.service';

// Guards authenticated-only routes until a real backend auth layer exists.
export const authGuard: CanActivateFn = () => {
  const appState = inject(AppStateService);
  const router = inject(Router);

  if (appState.currentUser()) {
    return true;
  }

  return router.createUrlTree(['/signin']);
};
