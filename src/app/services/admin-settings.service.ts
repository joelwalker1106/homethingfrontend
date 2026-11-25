import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { SiteSettings } from '../pages/mainland/models';

@Injectable({ providedIn: 'root' })
export class AdminSettingsService {
  private readonly http = inject(HttpClient);

  get() {
    return this.http.get<SiteSettings>('/api/settings/manage');
  }

  save(settings: SiteSettings) {
    return this.http.put<SiteSettings>('/api/settings', settings);
  }

  uploadImage(file: File) {
    const form = new FormData();
    form.append('file', file);
    form.append('folder', 'site-settings');
    return this.http.post<{ url: string }>('/api/upload', form);
  }
}
