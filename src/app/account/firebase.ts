import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Auth, connectAuthEmulator, getAuth } from 'firebase/auth';
import { environment } from 'src/environments/environment';

export function firebaseApp(): FirebaseApp {
  return getApps()[0] ?? initializeApp(environment.firebase);
}

let auth: Auth | undefined;

export function firebaseAuth(): Auth {
  if (!auth) {
    auth = getAuth(firebaseApp());
    if (environment.emulators) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  }
  return auth;
}
