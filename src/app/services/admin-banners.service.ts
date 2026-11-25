import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { HomeBanner } from '../pages/mainland/models';

export type HomeBannerPayload = Omit<HomeBanner, 'id' | 'updatedAt'> & { id?: string };

@Injectable({ providedIn: 'root' })
export class AdminBannersService {
  private readonly http = inject(HttpClient);

  list() {
    return this.http.get<HomeBanner[]>('/api/banners/manage');
  }

  create(payload: HomeBannerPayload) {
    return this.http.post<HomeBanner>('/api/banners', payload);
  }

  update(id: string, payload: HomeBannerPayload) {
    return this.http.put<HomeBanner>(`/api/banners/${id}`, payload);
  }

  duplicate(id: string) {
    return this.http.post<HomeBanner>(`/api/banners/${id}/duplicate`, {});
  }

  remove(id: string) {
    return this.http.delete<{ ok: boolean }>(`/api/banners/${id}`);
  }

  uploadImage(file: File) {
    const form = new FormData();
    form.append('file', file);
    form.append('folder', 'banners');
    return this.http.post<{ url: string }>('/api/upload', form);
  }
}
