import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../../../../services/catalog.service';
import { HomeCategory } from '../../models';

@Component({
  selector: 'app-category-section',
  imports: [RouterLink],
  templateUrl: './category-section.html',
  styleUrl: './category-section.scss',
})
export class CategorySection {
  private readonly catalog = inject(CatalogService);
  protected readonly categories = signal<HomeCategory[]>([]);

  constructor() {
    this.catalog.getHomeCategories().subscribe((categories) => this.categories.set(categories));
  }

  /** Convert "/products/a" into ['/products', 'a'] */
  protected linkCommands(item: HomeCategory): string[] {
    const link = (item.link || `/products/${item.id}`).trim();
    if (!link.startsWith('/')) {
      return ['/'];
    }
    const parts = link.split('/').filter(Boolean);
    return ['/', ...parts];
  }
}
