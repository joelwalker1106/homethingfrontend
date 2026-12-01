import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminMenusService } from '../../../services/admin-menus.service';
import { CatalogService } from '../../../services/catalog.service';
import {
  CategoryItem,
  NavLinkType,
  NavMenu,
  NavMenuItem,
  NavMenuLocation,
} from '../../mainland/models';

type MenuForm = {
  id: string;
  name: string;
  location: NavMenuLocation;
  enabled: boolean;
  sortOrder: number;
};

type ItemForm = {
  id: string;
  parentId: string | null;
  label: string;
  linkType: NavLinkType;
  linkValue: string;
  icon: string;
  openInNew: boolean;
  enabled: boolean;
};

type FlatItem = NavMenuItem & { depth: number };

const PAGE_OPTIONS = [
  { label: '首頁 (/)', value: '/' },
  { label: '全部商品 (/products)', value: '/products' },
  { label: '熱銷商品 (/#hot)', value: '/#hot' },
  { label: '最新上架 (/#new)', value: '/#new' },
  { label: '優惠活動 (/#sale)', value: '/#sale' },
  { label: '品牌館 (/brand)', value: '/brand' },
  { label: '部落格 (/blog)', value: '/blog' },
  { label: '關於我們 (/about)', value: '/about' },
  { label: '聯絡我們 (/contact)', value: '/contact' },
];

const ICON_OPTIONS = [
  { id: '', label: '無' },
  { id: 'home', label: '首頁' },
  { id: 'grid', label: '網格' },
  { id: 'tag', label: '標籤' },
  { id: 'spark', label: '新品' },
  { id: 'gift', label: '優惠' },
  { id: 'box', label: '品牌' },
  { id: 'doc', label: '文件' },
];

@Component({
  selector: 'app-admin-menus',
  imports: [FormsModule],
  templateUrl: './admin-menus.html',
  styleUrl: './admin-menus.scss',
})
export class AdminMenus implements OnInit {
  private readonly api = inject(AdminMenusService);
  private readonly catalog = inject(CatalogService);

  protected readonly pageOptions = PAGE_OPTIONS;
  protected readonly iconOptions = ICON_OPTIONS;

  protected readonly menus = signal<NavMenu[]>([]);
  protected readonly categories = signal<CategoryItem[]>([]);
  protected readonly selectedMenuId = signal<string | null>(null);
  protected readonly draftItems = signal<NavMenuItem[]>([]);
  protected readonly expandedIds = signal<Set<string>>(new Set());
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly busyMessage = signal('處理中...');
  protected readonly error = signal<string | null>(null);
  protected readonly dirty = signal(false);

  protected readonly menuDialogOpen = signal(false);
  protected readonly itemDialogOpen = signal(false);
  protected readonly editingMenuId = signal<string | null>(null);
  protected readonly editingItemId = signal<string | null>(null);
  protected readonly editingParentId = signal<string | null>(null);

  protected menuForm: MenuForm = this.emptyMenuForm();
  protected itemForm: ItemForm = this.emptyItemForm();

  protected readonly selectedMenu = computed(() =>
    this.menus().find((menu) => menu.id === this.selectedMenuId()) || null,
  );

  protected readonly flatItems = computed(() => this.flatten(this.draftItems()));

  protected readonly editorTitle = computed(() =>
    this.selectedMenu() ? `編輯：${this.selectedMenu()!.name}` : '選單項目',
  );

  protected readonly menuDialogTitle = computed(() =>
    this.editingMenuId() ? '編輯選單' : '新增選單',
  );

  protected readonly itemDialogTitle = computed(() =>
    this.editingItemId() ? '編輯選單項目' : '新增選單項目',
  );

  ngOnInit(): void {
    this.catalog.getCategoriesManage().subscribe((categories) => this.categories.set(categories));
    this.reload();
  }

  protected reload(): void {
    this.loading.set(true);
    this.error.set(null);
    this.beginBusy('載入選單中...');
    this.api.list().subscribe({
      next: (menus) => {
        this.menus.set(menus);
        const current = this.selectedMenuId();
        const nextId =
          (current && menus.some((menu) => menu.id === current) && current) ||
          menus.find((menu) => menu.location === 'header')?.id ||
          menus[0]?.id ||
          null;
        this.selectedMenuId.set(nextId);
        this.loadDraftFromSelected();
        this.loading.set(false);
        this.endBusy();
      },
      error: () => {
        this.error.set('無法載入導覽選單');
        this.loading.set(false);
        this.endBusy();
      },
    });
  }

  protected selectMenu(menu: NavMenu): void {
    if (this.dirty() && !confirm('目前選單有未儲存變更，確定切換？')) {
      return;
    }
    this.selectedMenuId.set(menu.id);
    this.loadDraftFromSelected();
  }

  protected startCreateMenu(): void {
    this.editingMenuId.set(null);
    this.menuForm = this.emptyMenuForm();
    this.menuForm.sortOrder = this.menus().length + 1;
    this.menuDialogOpen.set(true);
  }

  protected startEditMenu(menu: NavMenu, event?: Event): void {
    event?.stopPropagation();
    this.editingMenuId.set(menu.id);
    this.menuForm = {
      id: menu.id,
      name: menu.name,
      location: menu.location,
      enabled: menu.enabled,
      sortOrder: menu.sortOrder,
    };
    this.menuDialogOpen.set(true);
  }

  protected closeMenuDialog(): void {
    this.menuDialogOpen.set(false);
    this.editingMenuId.set(null);
  }

  protected saveMenuMeta(): void {
    if (this.busy()) {
      return;
    }
    this.beginBusy('儲存選單中...');
    this.error.set(null);
    const payload = {
      name: this.menuForm.name.trim(),
      location: this.menuForm.location,
      enabled: this.menuForm.enabled,
      sortOrder: Number(this.menuForm.sortOrder) || 0,
    };
    const request$ = this.editingMenuId()
      ? this.api.update(this.editingMenuId()!, payload)
      : this.api.create(payload);

    request$.subscribe({
      next: (menu) => {
        this.endBusy();
        this.closeMenuDialog();
        this.selectedMenuId.set(menu.id);
        this.reload();
      },
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '儲存選單失敗');
        this.endBusy();
      },
    });
  }

  protected removeMenu(menu: NavMenu, event?: Event): void {
    event?.stopPropagation();
    if (this.busy()) {
      return;
    }
    if (!confirm(`確定刪除選單「${menu.name}」？`)) {
      return;
    }
    this.beginBusy('刪除選單中...');
    this.api.remove(menu.id).subscribe({
      next: () => {
        if (this.selectedMenuId() === menu.id) {
          this.selectedMenuId.set(null);
          this.draftItems.set([]);
          this.dirty.set(false);
        }
        this.endBusy();
        this.reload();
      },
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '刪除選單失敗');
        this.endBusy();
      },
    });
  }

  protected startCreateItem(parentId: string | null = null): void {
    if (!this.selectedMenu()) {
      this.error.set('請先選擇選單');
      return;
    }
    this.editingItemId.set(null);
    this.editingParentId.set(parentId);
    this.itemForm = this.emptyItemForm();
    this.itemForm.parentId = parentId;
    this.itemDialogOpen.set(true);
  }

  protected startEditItem(item: NavMenuItem): void {
    this.editingItemId.set(item.id);
    this.editingParentId.set(item.parentId);
    this.itemForm = {
      id: item.id,
      parentId: item.parentId,
      label: item.label,
      linkType: item.linkType,
      linkValue: item.linkValue,
      icon: item.icon || '',
      openInNew: item.openInNew,
      enabled: item.enabled,
    };
    this.itemDialogOpen.set(true);
  }

  protected closeItemDialog(): void {
    this.itemDialogOpen.set(false);
    this.editingItemId.set(null);
  }

  protected onLinkTypeChange(type: NavLinkType): void {
    this.itemForm.linkType = type;
    if (type === 'page') {
      this.itemForm.linkValue = PAGE_OPTIONS[0]?.value || '/';
    } else if (type === 'category') {
      this.itemForm.linkValue = this.categories()[0]?.id || '';
    } else {
      this.itemForm.linkValue = '';
    }
  }

  protected saveItem(): void {
    const label = this.itemForm.label.trim();
    const linkValue = this.itemForm.linkValue.trim();
    if (!label || !linkValue) {
      this.error.set('請填寫選單名稱與連結目標');
      return;
    }

    const nextItem: NavMenuItem = {
      id: this.editingItemId() || `temp-${Date.now().toString(36)}`,
      parentId: this.itemForm.parentId,
      label,
      linkType: this.itemForm.linkType,
      linkValue,
      icon: this.itemForm.icon,
      openInNew: this.itemForm.openInNew,
      enabled: this.itemForm.enabled,
      sortOrder: 0,
      children: [],
    };

    if (this.editingItemId()) {
      const existing = this.findItem(this.draftItems(), this.editingItemId()!);
      nextItem.children = existing?.children ? [...existing.children] : [];
      this.draftItems.set(this.replaceItem(this.draftItems(), nextItem));
    } else {
      this.draftItems.set(this.insertItem(this.draftItems(), nextItem, this.editingParentId()));
    }

    if (nextItem.children?.length) {
      this.expandedIds.update((set) => new Set(set).add(nextItem.id));
    }
    this.dirty.set(true);
    this.closeItemDialog();
  }

  protected removeItem(item: NavMenuItem): void {
    if (!confirm(`確定刪除「${item.label}」？`)) {
      return;
    }
    this.draftItems.set(this.deleteItem(this.draftItems(), item.id));
    this.dirty.set(true);
  }

  protected toggleExpand(id: string): void {
    this.expandedIds.update((set) => {
      const next = new Set(set);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  protected isExpanded(id: string): boolean {
    return this.expandedIds().has(id);
  }

  protected moveItem(item: NavMenuItem, direction: -1 | 1): void {
    this.draftItems.set(this.reorderSibling(this.draftItems(), item.id, direction));
    this.dirty.set(true);
  }

  protected indentItem(item: FlatItem): void {
    const siblings = this.getSiblings(this.draftItems(), item.parentId);
    const index = siblings.findIndex((row) => row.id === item.id);
    if (index <= 0) {
      return;
    }
    const newParent = siblings[index - 1];
    const moved: NavMenuItem = {
      ...item,
      parentId: newParent.id,
      children: item.children || [],
    };
    const without = this.deleteItem(this.draftItems(), item.id);
    this.draftItems.set(this.insertItem(without, moved, newParent.id));
    this.expandedIds.update((set) => new Set(set).add(newParent.id));
    this.dirty.set(true);
  }

  protected outdentItem(item: FlatItem): void {
    if (!item.parentId) {
      return;
    }
    const parent = this.findItem(this.draftItems(), item.parentId);
    if (!parent) {
      return;
    }
    const moved: NavMenuItem = {
      ...item,
      parentId: parent.parentId,
      children: item.children || [],
    };
    const without = this.deleteItem(this.draftItems(), item.id);
    this.draftItems.set(this.insertItemAfter(without, moved, parent.id));
    this.dirty.set(true);
  }

  protected saveTree(): void {
    const menu = this.selectedMenu();
    if (!menu || this.busy()) {
      return;
    }
    this.beginBusy('儲存選單中...');
    this.error.set(null);
    this.api.saveTree(menu.id, this.draftItems()).subscribe({
      next: (updated) => {
        this.menus.update((list) => list.map((row) => (row.id === updated.id ? updated : row)));
        this.draftItems.set(this.cloneItems(updated.items));
        this.dirty.set(false);
        this.endBusy();
      },
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '儲存選單失敗');
        this.endBusy();
      },
    });
  }

  protected previewMenu(): void {
    window.open('/', '_blank', 'noopener');
  }

  protected locationLabel(location: NavMenuLocation): string {
    switch (location) {
      case 'header':
        return '網站上方';
      case 'footer':
        return '頁尾';
      default:
        return '其他';
    }
  }

  protected hrefOf(item: NavMenuItem): string {
    if (item.linkType === 'category') {
      return `/products/${item.linkValue}`;
    }
    return item.linkValue || '#';
  }

  protected iconLabel(icon: string): string {
    return this.iconOptions.find((item) => item.id === icon)?.label || '無';
  }

  private loadDraftFromSelected(): void {
    const menu = this.selectedMenu();
    this.draftItems.set(menu ? this.cloneItems(menu.items) : []);
    const expanded = new Set<string>();
    const walk = (items: NavMenuItem[]) => {
      for (const item of items) {
        if (item.children?.length) {
          expanded.add(item.id);
          walk(item.children);
        }
      }
    };
    if (menu) {
      walk(menu.items);
    }
    this.expandedIds.set(expanded);
    this.dirty.set(false);
  }

  private flatten(items: NavMenuItem[], depth = 0, acc: FlatItem[] = []): FlatItem[] {
    for (const item of items) {
      acc.push({ ...item, depth, children: item.children || [] });
      if (item.children?.length && this.isExpanded(item.id)) {
        this.flatten(item.children, depth + 1, acc);
      }
    }
    return acc;
  }

  private cloneItems(items: NavMenuItem[]): NavMenuItem[] {
    return items.map((item) => ({
      ...item,
      children: item.children ? this.cloneItems(item.children) : [],
    }));
  }

  private findItem(items: NavMenuItem[], id: string): NavMenuItem | null {
    for (const item of items) {
      if (item.id === id) {
        return item;
      }
      const child = this.findItem(item.children || [], id);
      if (child) {
        return child;
      }
    }
    return null;
  }

  private getSiblings(items: NavMenuItem[], parentId: string | null): NavMenuItem[] {
    if (!parentId) {
      return items;
    }
    const parent = this.findItem(items, parentId);
    return parent?.children || [];
  }

  private replaceItem(items: NavMenuItem[], next: NavMenuItem): NavMenuItem[] {
    return items.map((item) => {
      if (item.id === next.id) {
        return { ...next, children: next.children || item.children || [] };
      }
      return {
        ...item,
        children: this.replaceItem(item.children || [], next),
      };
    });
  }

  private deleteItem(items: NavMenuItem[], id: string): NavMenuItem[] {
    return items
      .filter((item) => item.id !== id)
      .map((item) => ({
        ...item,
        children: this.deleteItem(item.children || [], id),
      }));
  }

  private insertItem(
    items: NavMenuItem[],
    next: NavMenuItem,
    parentId: string | null,
  ): NavMenuItem[] {
    if (!parentId) {
      return [...items, { ...next, parentId: null, sortOrder: items.length + 1 }];
    }
    return items.map((item) => {
      if (item.id === parentId) {
        const children = [...(item.children || []), { ...next, parentId, sortOrder: (item.children?.length || 0) + 1 }];
        return { ...item, children };
      }
      return {
        ...item,
        children: this.insertItem(item.children || [], next, parentId),
      };
    });
  }

  private insertItemAfter(
    items: NavMenuItem[],
    next: NavMenuItem,
    afterId: string,
  ): NavMenuItem[] {
    const result: NavMenuItem[] = [];
    for (const item of items) {
      result.push({
        ...item,
        children: this.insertItemAfter(item.children || [], next, afterId),
      });
      if (item.id === afterId) {
        result.push({ ...next, parentId: item.parentId });
      }
    }
    return result;
  }

  private reorderSibling(
    items: NavMenuItem[],
    id: string,
    direction: -1 | 1,
  ): NavMenuItem[] {
    const index = items.findIndex((item) => item.id === id);
    if (index >= 0) {
      const target = index + direction;
      if (target < 0 || target >= items.length) {
        return items;
      }
      const clone = [...items];
      const [moved] = clone.splice(index, 1);
      clone.splice(target, 0, moved);
      return clone.map((item, i) => ({ ...item, sortOrder: i + 1 }));
    }
    return items.map((item) => ({
      ...item,
      children: this.reorderSibling(item.children || [], id, direction),
    }));
  }

  private beginBusy(message: string): void {
    this.busyMessage.set(message);
    this.busy.set(true);
  }

  private endBusy(): void {
    this.busy.set(false);
  }

  private emptyMenuForm(): MenuForm {
    return {
      id: '',
      name: '',
      location: 'header',
      enabled: true,
      sortOrder: 1,
    };
  }

  private emptyItemForm(): ItemForm {
    return {
      id: '',
      parentId: null,
      label: '',
      linkType: 'page',
      linkValue: '/',
      icon: '',
      openInNew: false,
      enabled: true,
    };
  }
}
