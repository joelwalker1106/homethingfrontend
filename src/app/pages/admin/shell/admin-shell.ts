import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map, startWith } from 'rxjs';
import { AuthService } from '../../../services/auth.service';

@Component({
  selector: 'app-admin-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-shell.html',
  styleUrl: './admin-shell.scss',
})
export class AdminShell {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly contentOpen = signal(true);
  protected readonly menuOpen = signal(false);
  protected readonly username = computed(() => this.auth.user()?.username || '管理員');

  protected readonly breadcrumb = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => this.breadcrumbFor(event.urlAfterRedirects)),
      startWith(this.breadcrumbFor(this.router.url)),
    ),
    { initialValue: this.breadcrumbFor(this.router.url) },
  );

  protected toggleContent(): void {
    this.contentOpen.update((open) => !open);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected logout(): void {
    this.auth.logout().subscribe();
  }

  private breadcrumbFor(url: string): string {
    if (url.startsWith('/admin/products')) {
      return '商品管理';
    }
    return '儀表板';
  }
}
