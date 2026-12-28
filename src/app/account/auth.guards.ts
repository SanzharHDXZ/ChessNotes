import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Sends people without an account to sign in, then back to the page they wanted. */
export const signedIn: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  return !!auth.account() || router.createUrlTree(['/sign-in'], { queryParams: { next: state.url } });
};

export const signedOut: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  return !auth.account() || router.createUrlTree(['/home']);
};
