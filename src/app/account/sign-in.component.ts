import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { authErrorMessage } from './auth-errors';
import { AuthService } from './auth.service';

type Mode = 'login' | 'signup' | 'reset';

@Component({
  selector: 'app-sign-in',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './sign-in.component.html',
  styleUrls: ['./sign-in.component.css']
})
export class SignInComponent {
  mode: Mode = 'login';
  email = '';
  password = '';
  showPassword = false;
  busy = false;
  error = '';
  message = '';

  constructor(private auth: AuthService, private router: Router, private route: ActivatedRoute) {
    // The menu can switch between the two while this page is open.
    route.queryParamMap.pipe(takeUntilDestroyed())
      .subscribe(query => this.switchTo(query.get('mode') === 'signup' ? 'signup' : 'login'));
  }

  get title(): string {
    return { login: 'Log in', signup: 'Create your account', reset: 'Reset your password' }[this.mode];
  }

  get submitLabel(): string {
    return { login: 'Log in', signup: 'Create account', reset: 'Send reset link' }[this.mode];
  }

  switchTo(mode: Mode): void {
    this.mode = mode;
    this.error = this.message = '';
  }

  async submit(): Promise<void> {
    const email = this.email.trim();
    if (this.mode === 'reset') {
      await this.attempt(async () => {
        await this.auth.resetPassword(email);
        this.message = `If ${email} has an account, a link to set a new password is on its way. Check spam too.`;
      });
      return;
    }
    const signUp = this.mode === 'signup';
    await this.enter(() => signUp ? this.auth.signUp(email, this.password) : this.auth.signIn(email, this.password));
  }

  google(): Promise<void> {
    return this.enter(() => this.auth.signInWithGoogle());
  }

  facebook(): Promise<void> {
    return this.enter(() => this.auth.signInWithFacebook());
  }

  private enter(signIn: () => Promise<void>): Promise<void> {
    return this.attempt(async () => {
      await signIn();
      await this.router.navigateByUrl(this.route.snapshot.queryParamMap.get('next') ?? '/home');
    });
  }

  private async attempt(action: () => Promise<void>): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.error = this.message = '';
    try {
      await action();
    } catch (error) {
      this.error = authErrorMessage(error);
      if (this.error) console.error('Sign-in failed', error);
    } finally {
      this.busy = false;
    }
  }
}
