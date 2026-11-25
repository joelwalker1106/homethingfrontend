import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminHomeCategoriesService } from '../../../services/admin-home-categories.service';
import { CategoryItem, HomeCategory } from '../../mainland/models';

type CategoryForm = {
  id: string;
  name: string;
  image: string;
  link: string;
  enabled: boolean;
  sortOrder: number;
};

@Component({
  selector: 'app-admin-home-categories',
  imports: [FormsModule],
  templateUrl: './admin-home-categories.html',
  styleUrl: './admin-home-categories.scss',
})
export class AdminHomeCategories implements OnInit {
  private readonly api = inject(AdminHomeCategoriesService);

  protected readonly items = signal<HomeCategory[]>([]);
  protected readonly productCategories = signal<CategoryItem[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly uploading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly editingId = signal<string | null>(null);
  protected readonly selectedIds = signal<Set<string>>(new Set());
  protected readonly showCategoryPicker = signal(false);

  protected form: CategoryForm = this.emptyForm();

  protected readonly itemCount = computed(() => this.items().length);
  protected readonly allSelected = computed(() => {
    const list = this.items();
    return list.length > 0 && list.every((item) => this.selectedIds().has(item.id));
  });
  protected readonly editorTitle = computed(() =>
    this.editingId() ? '編輯熱門分類' : '新增熱門分類',
  );

  ngOnInit(): void {
    this.reload();
    this.api.listProductCategories().subscribe({
      next: (categories) => this.productCategories.set(categories),
    });
  }

  protected reload(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.list().subscribe({
      next: (items) => {
        this.items.set(items);
        this.loading.set(false);
        if (!this.editingId() && items.length) {
          this.startEdit(items[0]);
        }
      },
      error: () => {
        this.error.set('無法載入熱門分類');
        this.loading.set(false);
      },
    });
  }

  protected startCreate(): void {
    this.form = this.emptyForm();
    this.form.sortOrder = this.items().length + 1;
    this.editingId.set(null);
    this.error.set(null);
    this.showCategoryPicker.set(false);
  }

  protected startEdit(item: HomeCategory): void {
    this.form = {
      id: item.id,
      name: item.name,
      image: item.image,
      link: item.link,
      enabled: item.enabled,
      sortOrder: item.sortOrder,
    };
    this.editingId.set(item.id);
    this.error.set(null);
    this.showCategoryPicker.set(false);
  }

  protected toggleSelectAll(checked: boolean): void {
    if (!checked) {
      this.selectedIds.set(new Set());
      return;
    }
    this.selectedIds.set(new Set(this.items().map((item) => item.id)));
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

  protected toggleEnabled(item: HomeCategory, enabled: boolean): void {
    this.api
      .update(item.id, {
        name: item.name,
        image: item.image,
        link: item.link,
        enabled,
        sortOrder: item.sortOrder,
      })
      .subscribe({
        next: (updated) => {
          this.items.update((list) =>
            list.map((row) => (row.id === updated.id ? updated : row)),
          );
          if (this.editingId() === updated.id) {
            this.form.enabled = updated.enabled;
          }
        },
        error: (err: { error?: { message?: string } }) => {
          this.error.set(err?.error?.message || '更新狀態失敗');
        },
      });
  }

  protected remove(item: HomeCategory): void {
    if (!confirm(`確定刪除「${item.name}」？`)) {
      return;
    }
    this.api.remove(item.id).subscribe({
      next: () => {
        if (this.editingId() === item.id) {
          this.startCreate();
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

  protected pickCategory(category: CategoryItem): void {
    this.form.link = `/products/${category.id}`;
    if (!this.form.name.trim()) {
      this.form.name = category.name;
    }
    if (!this.form.image.trim()) {
      this.form.image = category.image;
    }
    this.showCategoryPicker.set(false);
  }

  protected cancelEdit(): void {
    const current = this.items().find((item) => item.id === this.editingId());
    if (current) {
      this.startEdit(current);
      return;
    }
    this.startCreate();
  }

  protected save(): void {
    this.saving.set(true);
    this.error.set(null);
    const payload = {
      name: this.form.name.trim(),
      image: this.form.image.trim(),
      link: this.form.link.trim(),
      enabled: this.form.enabled,
      sortOrder: Number(this.form.sortOrder) || 0,
    };

    const request$ = this.editingId()
      ? this.api.update(this.editingId()!, payload)
      : this.api.create(payload);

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
      link: '',
      enabled: true,
      sortOrder: 1,
    };
  }
}
