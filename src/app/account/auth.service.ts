import { Injectable, NgZone, signal } from '@angular/core';
import {
  AuthProvider, EmailAuthProvider, FacebookAuthProvider, GoogleAuthProvider, User, createUserWithEmailAndPassword, deleteUser,
  onAuthStateChanged, reauthenticateWithCredential, reauthenticateWithPopup, sendPasswordResetEmail, signInWithEmailAndPassword,
  signInWithPopup, signOut, updatePassword, updateProfile
} from 'firebase/auth';
import { firebaseAuth } from './firebase';

export interface Account {
  id: string;
  name: string;
}

export interface AccountDetails {
  email: string;
  /** Without one, the person logs in through another site. */
  hasPassword: boolean;
  /** "Google" or "Facebook", if they log in that way. */
  provider?: string;
  created?: Date;
}

const toAccount = (user: User): Account => ({ id: user.uid, name: user.displayName || user.email?.split('@')[0] || 'Player' });

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth = firebaseAuth();

  /** Undefined until Firebase has checked whether someone is already signed in. */
  readonly account = signal<Account | null | undefined>(undefined);
  readonly ready: Promise<void>;

  constructor(zone: NgZone) {
    this.ready = new Promise(resolve => {
      onAuthStateChanged(this.auth, user => zone.run(() => {
        this.account.set(user && toAccount(user));
        resolve();
      }));
    });
  }

  signIn(email: string, password: string): Promise<void> {
    return this.finish(signInWithEmailAndPassword(this.auth, email, password));
  }

  signUp(email: string, password: string): Promise<void> {
    return this.finish(createUserWithEmailAndPassword(this.auth, email, password));
  }

  signInWithGoogle(): Promise<void> {
    const provider = new GoogleAuthProvider();
    // Otherwise a browser with one Google account signs in without letting the person choose another.
    provider.setCustomParameters({ prompt: 'select_account' });
    return this.finish(this.popup(provider));
  }

  signInWithFacebook(): Promise<void> {
    return this.finish(this.popup(new FacebookAuthProvider()));
  }

  resetPassword(email: string): Promise<void> {
    return sendPasswordResetEmail(this.auth, email);
  }

  signOut(): Promise<void> {
    return signOut(this.auth);
  }

  details(): AccountDetails {
    const { email, providerData, metadata } = this.user();
    const uses = (id: string) => providerData.some(({ providerId }) => providerId === id);
    return {
      email: email ?? '',
      hasPassword: uses(EmailAuthProvider.PROVIDER_ID),
      provider: uses(GoogleAuthProvider.PROVIDER_ID) ? 'Google' : uses(FacebookAuthProvider.PROVIDER_ID) ? 'Facebook' : undefined,
      created: metadata.creationTime ? new Date(metadata.creationTime) : undefined
    };
  }

  async rename(name: string): Promise<void> {
    const user = this.user();
    await updateProfile(user, { displayName: name });
    this.account.set(toAccount(user));
  }

  /** Firebase asks for this again before it changes a password or deletes an account. */
  async confirmIdentity(password: string): Promise<void> {
    const user = this.user();
    const { email, hasPassword, provider } = this.details();
    if (hasPassword) await reauthenticateWithCredential(user, EmailAuthProvider.credential(email, password));
    else await reauthenticateWithPopup(user, provider === 'Facebook' ? new FacebookAuthProvider() : new GoogleAuthProvider());
  }

  async changePassword(current: string, next: string): Promise<void> {
    await this.confirmIdentity(current);
    await updatePassword(this.user(), next);
  }

  /** Only the sign-in itself; what the person saved must be deleted before, while they still have access to it. */
  deleteAccount(): Promise<void> {
    return deleteUser(this.user());
  }

  private user(): User {
    if (!this.auth.currentUser) throw new Error('Nobody is signed in');
    return this.auth.currentUser;
  }

  private popup(provider: AuthProvider) {
    return signInWithPopup(this.auth, provider);
  }

  /** Sets the account at once, so the page opened right after signing in already sees it. */
  private async finish(signingIn: Promise<{ user: User }>): Promise<void> {
    this.account.set(toAccount((await signingIn).user));
  }
}
