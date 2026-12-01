import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CategoryItem, HomeCategory } from '../pages/mainland/models';

export type HomeCategoryPayload = Omit<HomeCategory, 'id' | 'updatedAt'> & { id?: string };

@Injectable({ providedIn: 'root' })
export class AdminHomeCategoriesService {
  private readonly http = inject(HttpClient);

  list() {
    return this.http.get<HomeCategory[]>('/api/home-categories/manage');
  }

  listProductCategories() {
    return this.http.get<CategoryItem[]>('/api/categories/manage', {
      params: { tree: '0' },
    });
  }

  create(payload: HomeCategoryPayload) {
    return this.http.post<HomeCategory>('/api/home-categories', payload);
  }

  update(id: string, payload: HomeCategoryPayload) {
    return this.http.put<HomeCategory>(`/api/home-categories/${id}`, payload);
  }

  remove(id: string) {
    return this.http.delete<{ ok: boolean }>(`/api/home-categories/${id}`);
  }

  uploadImage(file: File) {
    const form = new FormData();
    form.append('file', file);
    form.append('folder', 'home-categories');
    return this.http.post<{ url: string }>('/api/upload', form);
  }
}
