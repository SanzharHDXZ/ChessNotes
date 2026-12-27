import { Component, OnInit } from "@angular/core";
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { MatDialogRef } from "@angular/material/dialog";
import { CommonModule } from "@angular/common";
import { AuthService } from "./auth.service";

@Component({
  selector: 'app-auth-dialog',
  standalone: true,
  imports: [
    CommonModule, 
    ReactiveFormsModule
  ],
  template: `
    <div class="auth-wrapper">
      <div class="auth-container">
        <div class="auth-content">
          <div class="auth-header">
            <h2>{{ isLogin ? 'Welcome Back' : 'Create Account' }}</h2>
            <p>{{ isLogin 
              ? 'Sign in to continue to your account' 
              : 'Create a new account to get started' 
            }}</p>
          </div>

          <form [formGroup]="authForm" (ngSubmit)="onSubmit()">
            <div class="form-group">
              <label for="email">Email Address</label>
              <input 
                type="email" 
                id="email"
                formControlName="email"
                placeholder="Enter your email"
                [class.input-error]="emailError"
              >
              <div *ngIf="emailError" class="error-message">
                {{ emailErrorMessage }}
              </div>
            </div>

            <div class="form-group">
              <label for="password">Password</label>
              <div class="password-wrapper">
                <input 
                  [type]="hidePassword ? 'password' : 'text'"
                  id="password"
                  formControlName="password"
                  placeholder="Enter your password"
                  [class.input-error]="passwordError"
                >
                <button 
                  type="button" 
                  class="password-toggle"
                  (click)="hidePassword = !hidePassword"
                >
                  {{ hidePassword ? '👁️' : '🔒' }}
                </button>
              </div>
              <div *ngIf="passwordError" class="error-message">
                {{ passwordErrorMessage }}
              </div>
            </div>

            <div *ngIf="!isLogin" class="form-group">
              <label for="confirmPassword">Confirm Password</label>
              <input 
                type="password"
                id="confirmPassword"
                formControlName="confirmPassword"
                placeholder="Confirm your password"
                [class.input-error]="confirmPasswordError"
              >
              <div *ngIf="confirmPasswordError" class="error-message">
                {{ confirmPasswordErrorMessage }}
              </div>
            </div>

            <button 
              type="submit" 
              class="submit-button"
              [disabled]="authForm.invalid"
            >
              {{ isLogin ? 'Sign In' : 'Sign Up' }}
            </button>

            <div class="social-login">
              <div class="divider">
                <span>or continue with</span>
              </div>
              <div class="social-buttons">
                <button 
                  type="button" 
                  class="social-google"
                  (click)="signInWithGoogle()"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M23.74 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.91a5.91 5.91 0 0 1-2.55 3.84v2.92h4.13c2.42-2.23 3.82-5.51 3.82-9"/>
                    <path fill="#34A853" d="M12 24c3.44 0 6.33-1.14 8.44-3.09l-4.13-2.92c-1.14.76-2.6 1.21-4.31 1.21a7.48 7.48 0 0 1-7.07-5.17H.71v3.02A12 12 0 0 0 12 24"/>
                    <path fill="#FBBC05" d="M4.93 14.03A7.26 7.26 0 0 1 4.56 12c0-.83.14-1.63.37-2.39V6.59H.71A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.41l3.66-2.38"/>
                    <path fill="#EA4335" d="M12 4.44c1.91 0 3.63.66 4.99 1.95l3.73-3.73A11.91 11.91 0 0 0 12 0 12 12 0 0 0 .71 6.59l3.66 2.83A7.48 7.48 0 0 1 12 4.44"/>
                  </svg>
                  Google
                </button>
                <button 
                  type="button" 
                  class="social-facebook"
                  (click)="signInWithFacebook()"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
                    <path fill="#3b5998" d="M22.675 0h-21.35C.555 0 0 .555 0 1.245v21.51C0 23.445.555 24 1.325 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24h-1.918c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.743 0 1.345-.602 1.345-1.345V1.345C24 .602 23.418 0 22.675 0z"/>
                  </svg>
                  Facebook
                </button>
              </div>
            </div>

            <div class="auth-switch">
              {{ isLogin 
                ? "Don't have an account?" 
                : 'Already have an account?' 
              }}
              <button 
                type="button" 
                class="switch-button"
                (click)="toggleMode()"
              >
                {{ isLogin ? 'Sign Up' : 'Sign In' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .auth-wrapper {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      background: linear-gradient(135deg, #121212 0%, #1e1e1e 100%);
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif;
      color: #e0e0e0;
    }

    .auth-container {
      width: 100%;
      max-width: 450px;
      padding: 2rem;
      background: #1f1f1f;
      border-radius: 16px;
      box-shadow: 
        0 30px 60px -10px rgba(0, 0, 0, 0.3), 
        0 18px 36px -18px rgba(0, 0, 0, 0.4);
      border: 1px solid #2c2c2c;
      transition: all 0.3s ease;
    }

    .auth-header {
      text-align: center;
      margin-bottom: 2rem;
    }

    .auth-header h2 {
      font-size: 2rem;
      color: #f0f0f0;
      margin-bottom: 0.5rem;
      font-weight: 600;
    }

    .auth-header p {
      color: #9e9e9e;
      font-size: 1rem;
    }

    form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    label {
      font-size: 0.875rem;
      color: #b0b0b0;
      font-weight: 500;
    }

    input {
      width: 100%;
      padding: 0.75rem 1rem;
      border: 2px solid #3a3a3a;
      border-radius: 8px;
      font-size: 1rem;
      background-color: #252525;
      color: #e0e0e0;
      transition: all 0.3s ease;
    }

    input:focus {
      outline: none;
      border-color: #4a90e2;
      box-shadow: 0 0 0 3px rgba(74, 144, 226, 0.2);
    }

    .input-error {
      border-color: #e74c3c;
    }

    .password-wrapper {
      position: relative;
    }

    .password-toggle {
      position: absolute;
      right: 10px;
      top: 50%;
      transform: translateY(-50%);
      background: none;
      border: none;
      cursor: pointer;
      font-size: 1.2rem;
    }

    .error-message {
      color: #e74c3c;
      font-size: 0.75rem;
      margin-top: 0.25rem;
    }

    .submit-button {
      width: 100%;
      padding: 0.875rem;
      background: #4a90e2;
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 1rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.3s ease;
      margin-top: 0.5rem;
    }

    .submit-button:hover:not(:disabled) {
      background: #3a7bd5;
      transform: translateY(-2px);
      box-shadow: 0 4px 10px rgba(74, 144, 226, 0.3);
    }

    .submit-button:disabled {
      background: #2c3e50;
      color: #7f8c8d;
      cursor: not-allowed;
    }

    .social-login {
      margin: 1.5rem 0;
    }

    .divider {
      display: flex;
      align-items: center;
      text-align: center;
      margin-bottom: 1rem;
    }

    .divider::before,
    .divider::after {
      content: '';
      flex: 1;
      border-bottom: 1px solid #3a3a3a;
    }

    .divider span {
      padding: 0 1rem;
      color: #7f8c8d;
      font-size: 0.875rem;
    }

    .social-buttons {
      display: flex;
      gap: 1rem;
      justify-content: center;
    }

    .social-buttons button {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.625rem 1rem;
      border: 2px solid #3a3a3a;
      border-radius: 8px;
      background: #252525;
      color: #e0e0e0;
      font-size: 0.875rem;
      cursor: pointer;
      transition: all 0.3s ease;
    }

    .social-buttons button:hover {
      border-color: #4a4a4a;
      transform: translateY(-2px);
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
    }

    .social-buttons svg {
      width: 1.25rem;
      height: 1.25rem;
    }

    .auth-switch {
      text-align: center;
      color: #9e9e9e;
      font-size: 0.875rem;
      margin-top: 1rem;
    }

    .switch-button {
      background: none;
      border: none;
      color: #4a90e2;
      font-weight: 600;
      cursor: pointer;
      margin-left: 0.25rem;
    }

    .switch-button:hover {
      text-decoration: underline;
    }
  `]
})
export class AuthDialogComponent implements OnInit {
  isLogin = true;
  hidePassword = true;
  authForm!: FormGroup;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private dialogRef: MatDialogRef<AuthDialogComponent>
  ) {}

  ngOnInit(): void {
    this.initForm();
  }

  get emailError() {
    const emailControl = this.authForm.get('email');
    return emailControl?.invalid && (emailControl?.dirty || emailControl?.touched);
  }

  get emailErrorMessage() {
    const emailControl = this.authForm.get('email');
    if (emailControl?.hasError('required')) return 'Email is required';
    if (emailControl?.hasError('email')) return 'Invalid email format';
    return '';
  }

  get passwordError() {
    const passwordControl = this.authForm.get('password');
    return passwordControl?.invalid && (passwordControl?.dirty || passwordControl?.touched);
  }

  get passwordErrorMessage() {
    const passwordControl = this.authForm.get('password');
    if (passwordControl?.hasError('required')) return 'Password is required';
    if (passwordControl?.hasError('minlength')) return 'Password must be at least 6 characters';
    return '';
  }

  get confirmPasswordError() {
    return this.authForm.hasError('passwordMismatch') && 
           this.authForm.get('confirmPassword')?.touched;
  }

  get confirmPasswordErrorMessage() {
    return 'Passwords do not match';
  }

  initForm(): void {
    if (this.isLogin) {
      this.authForm = this.fb.group({
        email: ['', [Validators.required, Validators.email]],
        password: ['', [Validators.required, Validators.minLength(6)]]
      });
    } else {
      this.authForm = this.fb.group({
        email: ['', [Validators.required, Validators.email]],
        password: ['', [Validators.required, Validators.minLength(6)]],
        confirmPassword: ['', [Validators.required]]
      }, { validators: this.passwordMatchValidator });
    }
  }

  passwordMatchValidator(form: FormGroup) {
    const password = form.get('password')?.value;
    const confirmPassword = form.get('confirmPassword')?.value;
    return password === confirmPassword ? null : { passwordMismatch: true };
  }

  async onSubmit(): Promise<void> {
    if (this.authForm.valid) {
      const { email, password } = this.authForm.value;
      
      try {
        let success: boolean;
        if (this.isLogin) {
          success = await this.authService.login(email, password);
        } else {
          success = await this.authService.register(email, password);
        }

        if (success) {
          this.dialogRef.close(true);
        }
      } catch (error: any) {
        console.error('Authentication Error', error);
      }
    }
  }

  async signInWithGoogle(): Promise<void> {
    try {
      await this.authService.signInWithGoogle();
      this.dialogRef.close(true);
    } catch (error: any) {
      console.error('Google Sign-In Error', error);
    }
  }

  async signInWithFacebook(): Promise<void> {
    try {
      await this.authService.signInWithFacebook();
      this.dialogRef.close(true);
    } catch (error: any) {
      console.error('Facebook Sign-In Error', error);
    }
  }

  toggleMode(): void {
    this.isLogin = !this.isLogin;
    this.initForm();
  }
}