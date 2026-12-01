import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CategoryItem } from '../pages/mainland/models';

export type CategoryPayload = {
  id: string;
  name: string;
  image: string;
  hidePrice?: boolean;
  sortOrder?: number;
  parentId?: string | null;
  enabled?: boolean;
  description?: string;
};

export type CategoryStats = {
  total: number;
  roots: number;
  children: number;
  products: number;
};

@Injectable({ providedIn: 'root' })
export class AdminCategoriesService {
  private readonly http = inject(HttpClient);

  list(asTree = true) {
    return this.http.get<CategoryItem[]>('/api/categories/manage', {
      params: { tree: asTree ? '1' : '0' },
    });
  }

  stats() {
    return this.http.get<CategoryStats>('/api/categories/stats');
  }

  create(payload: CategoryPayload) {
    return this.http.post<CategoryItem>('/api/categories', payload);
  }

  update(id: string, payload: CategoryPayload) {
    return this.http.put<CategoryItem>(`/api/categories/${id}`, payload);
  }

  duplicate(id: string) {
    return this.http.post<CategoryItem>(`/api/categories/${id}/duplicate`, {});
  }

  remove(id: string) {
    return this.http.delete<{ ok: boolean }>(`/api/categories/${id}`);
  }

  uploadImage(file: File) {
    const form = new FormData();
    form.append('file', file);
    form.append('folder', 'categories');
    return this.http.post<{ url: string }>('/api/upload', form);
  }
}
