import { Component, inject, OnInit } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { Menu } from './components/menu/menu';
import { SiteFooter } from './pages/mainland/components/site-footer/site-footer';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Menu, SiteFooter],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  ngOnInit(): void {
    if (this.auth.isLoggedIn()) {
      this.auth.restoreSession().subscribe();
    }
  }

  protected readonly showSiteChrome = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => !this.isChromeHidden(event.urlAfterRedirects)),
      startWith(!this.isChromeHidden(this.router.url)),
    ),
    { initialValue: !this.isChromeHidden(this.router.url) },
  );

  private isChromeHidden(url: string): boolean {
    return url.startsWith('/dashboard');
  }
}
