import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

export type MediaFolder = {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  count: number;
};

export type MediaAsset = {
  id: string;
  folderId: string;
  folderName?: string;
  folderSlug?: string;
  filename: string;
  originalName: string;
  url: string;
  r2Key: string;
  contentType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  tags: string[];
  description: string;
  createdAt: string;
  updatedAt?: string;
};

export type MediaStats = {
  usedBytes: number;
  quotaBytes: number;
  fileCount: number;
};

@Injectable({ providedIn: 'root' })
export class AdminMediaService {
  private readonly http = inject(HttpClient);

  listFolders() {
    return this.http.get<MediaFolder[]>('/api/media/folders');
  }

  createFolder(payload: { name: string; slug?: string }) {
    return this.http.post<MediaFolder>('/api/media/folders', payload);
  }

  stats() {
    return this.http.get<MediaStats>('/api/media/stats');
  }

  list(options: {
    folderId?: string;
    keyword?: string;
    type?: string;
    sort?: string;
  } = {}) {
    let params = new HttpParams();
    if (options.folderId) {
      params = params.set('folderId', options.folderId);
    }
    if (options.keyword) {
      params = params.set('keyword', options.keyword);
    }
    if (options.type) {
      params = params.set('type', options.type);
    }
    if (options.sort) {
      params = params.set('sort', options.sort);
    }
    return this.http.get<MediaAsset[]>('/api/media', { params });
  }

  upload(file: File, folderId: string, extra?: { description?: string; tags?: string[] }) {
    const form = new FormData();
    form.append('file', file);
    form.append('folderId', folderId);
    if (extra?.description) {
      form.append('description', extra.description);
    }
    if (extra?.tags?.length) {
      form.append('tags', JSON.stringify(extra.tags));
    }
    return this.http.post<MediaAsset>('/api/media/upload', form);
  }

  update(
    id: string,
    payload: { filename?: string; folderId?: string; description?: string; tags?: string[] },
  ) {
    return this.http.put<MediaAsset>(`/api/media/${id}`, payload);
  }

  move(ids: string[], folderId: string) {
    return this.http.post<{ ok: boolean; count: number }>('/api/media/move', { ids, folderId });
  }

  remove(ids: string[]) {
    return this.http.post<{ ok: boolean; count: number }>('/api/media/delete', { ids });
  }
}
