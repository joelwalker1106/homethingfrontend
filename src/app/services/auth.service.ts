import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, map, of, tap } from 'rxjs';

const TOKEN_KEY = 'homething_admin_token';
const USER_KEY = 'homething_auth_user';

type AuthUser = {
  username: string;
  role: 'admin';
};

type LoginResponse = {
  token: string;
  user: AuthUser;
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly tokenSignal = signal<string | null>(this.readToken());
  private readonly userSignal = signal<AuthUser | null>(this.readUser());

  readonly token = this.tokenSignal.asReadonly();
  readonly user = this.userSignal.asReadonly();
  readonly isLoggedIn = computed(() => Boolean(this.tokenSignal()));
  readonly isAdmin = computed(() => this.userSignal()?.role === 'admin');

  login(username: string, password: string) {
    return this.http.post<LoginResponse>('/api/login', { username, password }).pipe(
      tap((response) => {
        this.persistSession(response.token, response.user);
      }),
    );
  }

  logout() {
    const token = this.tokenSignal();
    this.clearSession();
    if (!token) {
      void this.router.navigateByUrl('/login');
      return of({ ok: true });
    }

    return this.http.post<{ ok: boolean }>('/api/logout', {}).pipe(
      catchError(() => of({ ok: true })),
      tap(() => {
        void this.router.navigateByUrl('/login');
      }),
    );
  }

  restoreSession() {
    if (!this.tokenSignal()) {
      return of(false);
    }

    return this.http.get<AuthUser>('/api/me').pipe(
      tap((user) => this.persistSession(this.tokenSignal() || '', user)),
      map(() => true),
      catchError(() => {
        this.clearSession();
        return of(false);
      }),
    );
  }

  private readToken(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }

  private readUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as AuthUser;
      if (parsed?.role === 'admin' && parsed.username) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }

  private persistSession(token: string, user: AuthUser): void {
    if (token) {
      this.tokenSignal.set(token);
    }
    this.userSignal.set(user);
    try {
      if (token) {
        localStorage.setItem(TOKEN_KEY, token);
      }
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch {
      // ignore storage failures
    }
  }

  private clearSession(): void {
    this.tokenSignal.set(null);
    this.userSignal.set(null);
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch {
      // ignore storage failures
    }
  }
}
