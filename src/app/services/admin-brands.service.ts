import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { BrandItem } from '../pages/mainland/models';

export type BrandPayload = {
  id: string;
  name: string;
  nameEn?: string;
  logo: string;
  description?: string;
  sortOrder?: number;
  enabled?: boolean;
};

export type BrandStats = {
  total: number;
  enabled: number;
  disabled: number;
  products: number;
};

@Injectable({ providedIn: 'root' })
export class AdminBrandsService {
  private readonly http = inject(HttpClient);

  list() {
    return this.http.get<BrandItem[]>('/api/brands/manage');
  }

  stats() {
    return this.http.get<BrandStats>('/api/brands/stats');
  }

  create(payload: BrandPayload) {
    return this.http.post<BrandItem>('/api/brands', payload);
  }

  update(id: string, payload: BrandPayload) {
    return this.http.put<BrandItem>(`/api/brands/${id}`, payload);
  }

  setSort(id: string, position: number) {
    return this.http.put<BrandItem>(`/api/brands/${id}/sort`, { position });
  }

  duplicate(id: string) {
    return this.http.post<BrandItem>(`/api/brands/${id}/duplicate`, {});
  }

  remove(id: string) {
    return this.http.delete<{ ok: boolean }>(`/api/brands/${id}`);
  }

  uploadImage(file: File) {
    const form = new FormData();
    form.append('file', file);
    form.append('folder', 'brands');
    return this.http.post<{ url: string }>('/api/upload', form);
  }
}
