import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { NAV_LINKS } from './nav-links';

@Component({
  selector: 'app-menu',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './menu.html',
  styleUrl: './menu.scss',
})
export class Menu {
  private readonly auth = inject(AuthService);

  protected readonly links = NAV_LINKS;
  protected readonly lang = signal<'zh' | 'en'>('zh');
  protected readonly menuOpen = signal(false);
  protected readonly isAdmin = this.auth.isAdmin;
  protected readonly accountLink = computed(() =>
    this.auth.isLoggedIn() ? '/' : '/login',
  );
  protected readonly accountLabel = computed(() =>
    this.auth.isLoggedIn() ? '會員' : '登入',
  );

  protected prevent(event: Event): void {
    event.preventDefault();
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }
}
