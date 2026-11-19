import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminProductsService } from '../../../services/admin-products.service';
import { Product } from '../../mainland/models';

@Component({
  selector: 'app-admin-products',
  imports: [RouterLink],
  templateUrl: './admin-products.html',
  styleUrl: './admin-products.scss',
})
export class AdminProducts implements OnInit {
  private readonly adminProducts = inject(AdminProductsService);

  protected readonly products = signal<Product[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.adminProducts.list().subscribe({
      next: (products) => {
        this.products.set(products);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('無法載入商品列表');
        this.loading.set(false);
      },
    });
  }
}
