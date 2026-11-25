import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { NavMenu, NavMenuItem, NavMenuLocation } from '../pages/mainland/models';

export type MenuPayload = {
  id?: string;
  name: string;
  location: NavMenuLocation;
  enabled: boolean;
  sortOrder: number;
};

@Injectable({ providedIn: 'root' })
export class AdminMenusService {
  private readonly http = inject(HttpClient);

  list() {
    return this.http.get<NavMenu[]>('/api/menus/manage');
  }

  create(payload: MenuPayload) {
    return this.http.post<NavMenu>('/api/menus', payload);
  }

  update(id: string, payload: MenuPayload) {
    return this.http.put<NavMenu>(`/api/menus/${id}`, payload);
  }

  remove(id: string) {
    return this.http.delete<{ ok: boolean }>(`/api/menus/${id}`);
  }

  saveTree(id: string, items: NavMenuItem[]) {
    return this.http.put<NavMenu>(`/api/menus/${id}/tree`, { items });
  }
}
