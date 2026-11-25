import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Product } from '../pages/mainland/models';

@Injectable({ providedIn: 'root' })
export class AdminProductsService {
  private readonly http = inject(HttpClient);

  list() {
    return this.http.get<Product[]>('/api/products/manage');
  }

  get(id: string) {
    return this.http.get<Product>(`/api/products/${id}`);
  }

  create(product: Product) {
    return this.http.post<Product>('/api/products', product);
  }

  update(id: string, product: Product) {
    return this.http.put<Product>(`/api/products/${id}`, product);
  }

  duplicate(id: string) {
    return this.http.post<Product>(`/api/products/${id}/duplicate`, {});
  }

  remove(id: string) {
    return this.http.delete<{ ok: boolean }>(`/api/products/${id}`);
  }

  uploadImage(file: File) {
    const form = new FormData();
    form.append('file', file);
    form.append('folder', 'products-imgs');
    return this.http.post<{ url: string }>('/api/upload', form);
  }
}
