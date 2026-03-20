import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AppStateService } from './app-state.service';

// Keep dashboard access explicit. Auth alone is not enough once admin-only
// surfaces start showing up in the app.
export const adminGuard: CanActivateFn = () => {
  const appState = inject(AppStateService);
  const router = inject(Router);
  const currentUser = appState.currentUser();

  if (currentUser?.role === 'admin') {
    return true;
  }

  return router.createUrlTree(['/chat']);
};
