import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../../../../services/catalog.service';
import { HomeBanner } from '../../models';

@Component({
  selector: 'app-hero-section',
  imports: [RouterLink],
  templateUrl: './hero-section.html',
  styleUrl: './hero-section.scss',
})
export class HeroSection implements OnInit {
  private readonly catalog = inject(CatalogService);

  protected readonly banners = signal<HomeBanner[]>([]);
  protected readonly slide = signal(0);

  protected readonly active = computed(() => {
    const items = this.banners();
    if (!items.length) {
      return null;
    }
    return items[Math.min(this.slide(), items.length - 1)];
  });

  protected readonly dots = computed(() => this.banners().map((_, index) => index));

  ngOnInit(): void {
    this.catalog.getHomeBanners().subscribe((banners) => {
      this.banners.set(banners);
      this.slide.set(0);
    });
  }
}
