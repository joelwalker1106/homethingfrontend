import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AdminCategoriesService,
  CategoryPayload,
  CategoryStats,
} from '../../../services/admin-categories.service';
import { CategoryItem } from '../../mainland/models';

type CategoryForm = {
  id: string;
  name: string;
  image: string;
  parentId: string;
  sortOrder: number;
  enabled: boolean;
  description: string;
};

type FlatRow = CategoryItem & {
  depth: number;
  hasChildren: boolean;
};

@Component({
  selector: 'app-admin-categories',
  imports: [FormsModule],
  templateUrl: './admin-categories.html',
  styleUrl: './admin-categories.scss',
})
export class AdminCategories implements OnInit {
  private readonly api = inject(AdminCategoriesService);

  protected readonly tree = signal<CategoryItem[]>([]);
  protected readonly stats = signal<CategoryStats>({
    total: 0,
    roots: 0,
    children: 0,
    products: 0,
  });
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly uploading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly editingId = signal<string | null>(null);
  protected readonly isCreating = signal(false);
  protected readonly keyword = signal('');
  protected readonly collapsed = signal<Set<string>>(new Set());
  protected readonly selectedIds = signal<Set<string>>(new Set());

  protected form: CategoryForm = this.emptyForm();

  protected readonly rootOptions = computed(() =>
    this.flatten(this.tree()).filter((item) => !item.parentId),
  );

  protected readonly flatRows = computed(() => {
    const kw = this.keyword().trim().toLowerCase();
    const collapsed = this.collapsed();
    const rows = this.flatten(this.tree()).filter((row) => {
      if (row.parentId && collapsed.has(row.parentId)) {
        return false;
      }
      if (!kw) {
        return true;
      }
      return row.name.toLowerCase().includes(kw) || row.id.toLowerCase().includes(kw);
    });
    return rows;
  });

  protected readonly editorTitle = computed(() => {
    if (this.isCreating()) {
      return '新增分類';
    }
    return this.editingId() ? '編輯分類' : '新增／編輯分類';
  });

  protected readonly editorOpen = computed(() => this.isCreating() || !!this.editingId());

  protected readonly allSelected = computed(() => {
    const rows = this.flatRows();
    return rows.length > 0 && rows.every((row) => this.selectedIds().has(row.id));
  });

  ngOnInit(): void {
    this.reload();
  }

  protected reload(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.list(true).subscribe({
      next: (items) => {
        this.tree.set(items);
        this.loading.set(false);
        if (!this.editorOpen() && items[0]) {
          this.startEdit(items[0]);
        }
      },
      error: () => {
        this.error.set('無法載入商品分類');
        this.loading.set(false);
      },
    });
    this.api.stats().subscribe({
      next: (stats) => this.stats.set(stats),
      error: () => undefined,
    });
  }

  protected startCreate(): void {
    this.form = this.emptyForm();
    this.form.sortOrder = this.rootOptions().length + 1;
    this.editingId.set(null);
    this.isCreating.set(true);
    this.error.set(null);
  }

  protected startEdit(item: CategoryItem): void {
    this.form = {
      id: item.id,
      name: item.name,
      image: item.image,
      parentId: item.parentId || '',
      sortOrder: item.sortOrder || 0,
      enabled: item.enabled !== false,
      description: item.description || '',
    };
    this.editingId.set(item.id);
    this.isCreating.set(false);
    this.error.set(null);
  }

  protected cancelEdit(): void {
    const current = this.findById(this.editingId());
    if (current) {
      this.startEdit(current);
      return;
    }
    this.isCreating.set(false);
    this.editingId.set(null);
    this.form = this.emptyForm();
  }

  protected expandAll(): void {
    this.collapsed.set(new Set());
  }

  protected collapseAll(): void {
    const next = new Set<string>();
    for (const row of this.flatten(this.tree())) {
      if (row.hasChildren) {
        next.add(row.id);
      }
    }
    this.collapsed.set(next);
  }

  protected toggleCollapse(id: string): void {
    const next = new Set(this.collapsed());
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    this.collapsed.set(next);
  }

  protected isCollapsed(id: string): boolean {
    return this.collapsed().has(id);
  }

  protected toggleSelectAll(checked: boolean): void {
    if (!checked) {
      this.selectedIds.set(new Set());
      return;
    }
    this.selectedIds.set(new Set(this.flatRows().map((row) => row.id)));
  }

  protected toggleSelect(id: string, checked: boolean): void {
    const next = new Set(this.selectedIds());
    if (checked) {
      next.add(id);
    } else {
      next.delete(id);
    }
    this.selectedIds.set(next);
  }

  protected isSelected(id: string): boolean {
    return this.selectedIds().has(id);
  }

  protected onKeyword(value: string): void {
    this.keyword.set(value);
  }

  protected slugifyName(): void {
    if (!this.isCreating() || this.form.id.trim()) {
      return;
    }
    this.form.id = this.toSlug(this.form.name);
  }

  protected toggleEnabled(item: CategoryItem, enabled: boolean): void {
    const payload: CategoryPayload = {
      id: item.id,
      name: item.name,
      image: item.image,
      hidePrice: item.hidePrice !== false,
      sortOrder: item.sortOrder || 0,
      parentId: item.parentId || null,
      enabled,
      description: item.description || '',
    };
    this.api.update(item.id, payload).subscribe({
      next: () => this.reload(),
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '更新狀態失敗');
      },
    });
  }

  protected saveSort(item: CategoryItem, value: string): void {
    const sortOrder = Number(value) || 0;
    if (sortOrder === (item.sortOrder || 0)) {
      return;
    }
    this.api
      .update(item.id, {
        id: item.id,
        name: item.name,
        image: item.image,
        hidePrice: item.hidePrice !== false,
        sortOrder,
        parentId: item.parentId || null,
        enabled: item.enabled !== false,
        description: item.description || '',
      })
      .subscribe({
        next: () => this.reload(),
        error: (err: { error?: { message?: string } }) => {
          this.error.set(err?.error?.message || '更新排序失敗');
        },
      });
  }

  protected duplicate(item: CategoryItem): void {
    this.api.duplicate(item.id).subscribe({
      next: (created) => {
        this.reload();
        this.startEdit(created);
      },
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '複製失敗');
      },
    });
  }

  protected remove(item: CategoryItem): void {
    if (!confirm(`確定刪除「${item.name}」？`)) {
      return;
    }
    this.api.remove(item.id).subscribe({
      next: () => {
        if (this.editingId() === item.id) {
          this.isCreating.set(false);
          this.editingId.set(null);
          this.form = this.emptyForm();
        }
        this.reload();
      },
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '刪除失敗');
      },
    });
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    this.uploading.set(true);
    this.error.set(null);
    this.api.uploadImage(file).subscribe({
      next: (result) => {
        this.form.image = result.url;
        this.uploading.set(false);
        input.value = '';
      },
      error: (err: { error?: { message?: string } }) => {
        this.uploading.set(false);
        this.error.set(err?.error?.message || '圖片上傳失敗');
        input.value = '';
      },
    });
  }

  protected clearImage(): void {
    this.form.image = '';
  }

  protected save(): void {
    if (!this.editorOpen()) {
      return;
    }
    this.saving.set(true);
    this.error.set(null);

    const id = this.isCreating() ? this.toSlug(this.form.id || this.form.name) : this.form.id;
    const payload: CategoryPayload = {
      id,
      name: this.form.name.trim(),
      image: this.form.image.trim(),
      hidePrice: true,
      sortOrder: Number(this.form.sortOrder) || 0,
      parentId: this.form.parentId || null,
      enabled: this.form.enabled,
      description: this.form.description.trim(),
    };

    const request$ = this.isCreating()
      ? this.api.create(payload)
      : this.api.update(this.editingId()!, payload);

    request$.subscribe({
      next: (item) => {
        this.saving.set(false);
        this.startEdit(item);
        this.reload();
      },
      error: (err: { error?: { message?: string } }) => {
        this.saving.set(false);
        this.error.set(err?.error?.message || '儲存失敗');
      },
    });
  }

  private emptyForm(): CategoryForm {
    return {
      id: '',
      name: '',
      image: '',
      parentId: '',
      sortOrder: 1,
      enabled: true,
      description: '',
    };
  }

  private flatten(items: CategoryItem[], depth = 0): FlatRow[] {
    const rows: FlatRow[] = [];
    for (const item of items) {
      const children = item.children || [];
      rows.push({
        ...item,
        depth,
        hasChildren: children.length > 0,
      });
      if (children.length) {
        rows.push(...this.flatten(children, depth + 1));
      }
    }
    return rows;
  }

  private findById(id: string | null): CategoryItem | undefined {
    if (!id) {
      return undefined;
    }
    return this.flatten(this.tree()).find((item) => item.id === id);
  }

  private toSlug(value: string): string {
    return value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-')
      .replace(/[\u4e00-\u9fff]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 64);
  }
}
