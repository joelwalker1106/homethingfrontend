import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map, startWith } from 'rxjs';
import { AuthService } from '../../../services/auth.service';

type Crumb = { label: string; link?: string };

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

  protected readonly crumbs = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => this.crumbsFor(event.urlAfterRedirects)),
      startWith(this.crumbsFor(this.router.url)),
    ),
    { initialValue: this.crumbsFor(this.router.url) },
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

  private crumbsFor(url: string): Crumb[] {
    if (url.startsWith('/dashboard/banners')) {
      return [
        { label: 'Home', link: '/' },
        { label: '網站內容' },
        { label: '首頁 Banner' },
      ];
    }
    if (url.startsWith('/dashboard/home-categories')) {
      return [
        { label: 'Home', link: '/' },
        { label: '網站內容' },
        { label: '熱門分類' },
      ];
    }
    if (url.startsWith('/dashboard/news')) {
      return [
        { label: 'Home', link: '/' },
        { label: '網站內容' },
        { label: '最新消息' },
      ];
    }
    if (url.startsWith('/dashboard/products')) {
      return [
        { label: 'Home', link: '/' },
        { label: '商品管理' },
      ];
    }
    if (url.startsWith('/dashboard/categories')) {
      return [
        { label: 'Home', link: '/' },
        { label: '商品管理' },
        { label: '商品分類' },
      ];
    }
    if (url.startsWith('/dashboard/brands')) {
      return [
        { label: 'Home', link: '/' },
        { label: '商品管理' },
        { label: '品牌管理' },
      ];
    }
    if (url.startsWith('/dashboard/menus')) {
      return [
        { label: 'Home', link: '/' },
        { label: '網站設定' },
        { label: '導覽選單' },
      ];
    }
    if (url.startsWith('/dashboard/media')) {
      return [
        { label: 'Home', link: '/' },
        { label: '媒體庫' },
      ];
    }
    if (url.startsWith('/dashboard/settings')) {
      return [
        { label: 'Home', link: '/' },
        { label: '網站設定' },
      ];
    }
    return [
      { label: 'Home', link: '/' },
      { label: '儀表板' },
    ];
  }
}
