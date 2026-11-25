import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { CatalogService } from '../../services/catalog.service';
import { NavLink } from '../../pages/mainland/models';
import { NAV_LINKS } from './nav-links';

@Component({
  selector: 'app-menu',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './menu.html',
  styleUrl: './menu.scss',
})
export class Menu implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);

  protected readonly links = signal<NavLink[]>(NAV_LINKS);
  protected readonly lang = signal<'zh' | 'en'>('zh');
  protected readonly menuOpen = signal(false);
  protected readonly isAdmin = this.auth.isAdmin;
  protected readonly accountLink = computed(() =>
    this.auth.isLoggedIn() ? '/' : '/login',
  );
  protected readonly accountLabel = computed(() =>
    this.auth.isLoggedIn() ? '會員' : '登入',
  );

  ngOnInit(): void {
    this.catalog.getHeaderNavLinks().subscribe((links) => this.links.set(links));
  }

  protected prevent(event: Event): void {
    event.preventDefault();
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected isInternal(href: string): boolean {
    return href.startsWith('/') && !href.startsWith('//');
  }
}
