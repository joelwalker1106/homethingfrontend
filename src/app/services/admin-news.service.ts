import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { NewsArticle } from '../pages/mainland/models';

export type NewsPayload = Omit<NewsArticle, 'id' | 'updatedAt'> & { id?: string };

@Injectable({ providedIn: 'root' })
export class AdminNewsService {
  private readonly http = inject(HttpClient);

  list() {
    return this.http.get<NewsArticle[]>('/api/news/manage');
  }

  create(payload: NewsPayload) {
    return this.http.post<NewsArticle>('/api/news', payload);
  }

  update(id: string, payload: NewsPayload) {
    return this.http.put<NewsArticle>(`/api/news/${id}`, payload);
  }

  duplicate(id: string) {
    return this.http.post<NewsArticle>(`/api/news/${id}/duplicate`, {});
  }

  remove(id: string) {
    return this.http.delete<{ ok: boolean }>(`/api/news/${id}`);
  }

  uploadImage(file: File) {
    const form = new FormData();
    form.append('file', file);
    form.append('folder', 'news');
    return this.http.post<{ url: string }>('/api/upload', form);
  }
}
