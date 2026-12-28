import { Injectable, NgZone, signal } from '@angular/core';
import {
  AuthProvider, FacebookAuthProvider, GoogleAuthProvider, User, createUserWithEmailAndPassword, onAuthStateChanged,
  sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut
} from 'firebase/auth';
import { firebaseAuth } from './firebase';

export interface Account {
  id: string;
  name: string;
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

  private popup(provider: AuthProvider) {
    return signInWithPopup(this.auth, provider);
  }

  /** Sets the account at once, so the page opened right after signing in already sees it. */
  private async finish(signingIn: Promise<{ user: User }>): Promise<void> {
    this.account.set(toAccount((await signingIn).user));
  }
}
