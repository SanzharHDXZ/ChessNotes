const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/wrong-password': 'Wrong email or password.',
  'auth/user-not-found': 'Wrong email or password.',
  'auth/invalid-email': 'This email address does not look right.',
  'auth/email-already-in-use': 'This email already has an account. Log in instead.',
  'auth/weak-password': 'Use a longer password, at least 6 characters.',
  'auth/password-does-not-meet-requirements': 'Use a stronger password: longer, with letters and numbers.',
  'auth/user-disabled': 'This account has been turned off.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes or reset your password.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.',
  'auth/account-exists-with-different-credential':
    'This email already has an account. Log in the way you did the first time.',
  'auth/operation-not-allowed': 'This way of signing in is not turned on yet.',
  'auth/configuration-not-found': 'Sign-in is not set up for this site yet.',
  'auth/user-mismatch': 'This is a different account. Choose the one you are logged in with.',
  'auth/unauthorized-domain': 'Sign-in is not allowed from this address yet.'
};

/** Closing the window is the person's own choice, not an error. */
const CANCELLED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'];

/** Text to show for a failure, or an empty string when nothing needs saying. */
export function authErrorMessage(error: unknown, unknownError = 'Could not sign in. Try again in a moment.'): string {
  const code = String((error as { code?: unknown } | null)?.code ?? '');
  if (CANCELLED.includes(code)) return '';
  if (code.startsWith('auth/api-key-not-valid')) return MESSAGES['auth/configuration-not-found'];
  return MESSAGES[code] ?? unknownError;
}
