import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AdminBrandsService,
  BrandPayload,
  BrandStats,
} from '../../../services/admin-brands.service';
import { BrandItem } from '../../mainland/models';

type BrandForm = {
  id: string;
  name: string;
  nameEn: string;
  logo: string;
  description: string;
  sortOrder: number;
  enabled: boolean;
};

@Component({
  selector: 'app-admin-brands',
  imports: [FormsModule],
  templateUrl: './admin-brands.html',
  styleUrl: './admin-brands.scss',
})
export class AdminBrands implements OnInit {
  private readonly api = inject(AdminBrandsService);

  protected readonly items = signal<BrandItem[]>([]);
  protected readonly stats = signal<BrandStats>({
    total: 0,
    enabled: 0,
    disabled: 0,
    products: 0,
  });
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly uploading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly dialogError = signal<string | null>(null);
  protected readonly editingId = signal<string | null>(null);
  protected readonly isCreating = signal(false);
  protected readonly dialogOpen = signal(false);
  protected readonly keyword = signal('');
  protected readonly statusFilter = signal<'all' | 'enabled' | 'disabled'>('all');
  protected readonly letterFilter = signal('all');
  protected readonly selectedIds = signal<Set<string>>(new Set());

  protected form: BrandForm = this.emptyForm();

  protected readonly letterOptions = computed(() => {
    const letters = new Set<string>();
    for (const item of this.items()) {
      const letter = this.initialOf(item);
      if (letter) {
        letters.add(letter);
      }
    }
    return [...letters].sort();
  });

  protected readonly filteredItems = computed(() => {
    const kw = this.keyword().trim().toLowerCase();
    const status = this.statusFilter();
    const letter = this.letterFilter();
    return this.items().filter((item) => {
      if (status === 'enabled' && item.enabled === false) {
        return false;
      }
      if (status === 'disabled' && item.enabled !== false) {
        return false;
      }
      if (letter !== 'all' && this.initialOf(item) !== letter) {
        return false;
      }
      if (!kw) {
        return true;
      }
      return (
        item.name.toLowerCase().includes(kw) ||
        (item.nameEn || '').toLowerCase().includes(kw) ||
        item.id.toLowerCase().includes(kw)
      );
    });
  });

  protected readonly editorTitle = computed(() =>
    this.isCreating() ? '新增品牌' : '編輯品牌',
  );

  protected readonly allSelected = computed(() => {
    const rows = this.filteredItems();
    return rows.length > 0 && rows.every((row) => this.selectedIds().has(row.id));
  });

  protected readonly sortOptions = computed(() => {
    const count = this.items().length + (this.isCreating() ? 1 : 0);
    return Array.from({ length: Math.max(count, 1) }, (_, index) => index + 1);
  });

  protected readonly listSortOptions = computed(() => {
    const count = this.items().length;
    return Array.from({ length: Math.max(count, 1) }, (_, index) => index + 1);
  });

  ngOnInit(): void {
    this.reload();
  }

  protected reload(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.list().subscribe({
      next: (items) => {
        this.items.set(items);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('無法載入品牌');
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
    this.form.sortOrder = this.items().length + 1;
    this.editingId.set(null);
    this.isCreating.set(true);
    this.dialogError.set(null);
    this.dialogOpen.set(true);
  }

  protected startEdit(item: BrandItem): void {
    this.form = {
      id: item.id,
      name: item.name,
      nameEn: item.nameEn || '',
      logo: item.logo,
      description: item.description || '',
      sortOrder: item.sortOrder || 1,
      enabled: item.enabled !== false,
    };
    this.editingId.set(item.id);
    this.isCreating.set(false);
    this.dialogError.set(null);
    this.dialogOpen.set(true);
  }

  protected closeDialog(): void {
    this.dialogOpen.set(false);
    this.isCreating.set(false);
    this.editingId.set(null);
    this.dialogError.set(null);
    this.form = this.emptyForm();
  }

  protected onDialogBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget && !this.saving() && !this.uploading()) {
      this.closeDialog();
    }
  }

  protected onKeyword(value: string): void {
    this.keyword.set(value);
  }

  protected onStatusFilter(value: string): void {
    this.statusFilter.set(value as 'all' | 'enabled' | 'disabled');
  }

  protected onLetterFilter(value: string): void {
    this.letterFilter.set(value);
  }

  protected slugifyName(): void {
    if (!this.isCreating() || this.form.id.trim()) {
      return;
    }
    const source = this.form.nameEn.trim() || this.form.name.trim();
    this.form.id = this.toSlug(source);
  }

  protected onSlugInput(value: string): void {
    this.form.id = this.normalizeSlugInput(value);
  }

  protected toggleSelectAll(checked: boolean): void {
    if (!checked) {
      this.selectedIds.set(new Set());
      return;
    }
    this.selectedIds.set(new Set(this.filteredItems().map((item) => item.id)));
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

  protected toggleEnabled(item: BrandItem, enabled: boolean): void {
    this.api
      .update(item.id, {
        id: item.id,
        name: item.name,
        nameEn: item.nameEn || '',
        logo: item.logo,
        description: item.description || '',
        sortOrder: item.sortOrder || 1,
        enabled,
      })
      .subscribe({
        next: () => this.reload(),
        error: (err: { error?: { message?: string } }) => {
          this.error.set(err?.error?.message || '更新狀態失敗');
        },
      });
  }

  protected saveSort(item: BrandItem, value: string | number): void {
    const sortOrder = Number(value) || 1;
    if (sortOrder === (item.sortOrder || 0)) {
      return;
    }
    this.api.setSort(item.id, sortOrder).subscribe({
      next: () => this.reload(),
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '更新排序失敗');
      },
    });
  }

  protected duplicate(item: BrandItem): void {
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

  protected remove(item: BrandItem): void {
    if (!confirm(`確定刪除「${item.name}」？`)) {
      return;
    }
    this.api.remove(item.id).subscribe({
      next: () => {
        if (this.editingId() === item.id) {
          this.closeDialog();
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
    this.dialogError.set(null);
    this.api.uploadImage(file).subscribe({
      next: (result) => {
        this.form.logo = result.url;
        this.uploading.set(false);
        input.value = '';
      },
      error: (err: { error?: { message?: string } }) => {
        this.uploading.set(false);
        this.dialogError.set(err?.error?.message || '圖片上傳失敗');
        input.value = '';
      },
    });
  }

  protected clearLogo(): void {
    this.form.logo = '';
  }

  protected save(): void {
    if (!this.dialogOpen()) {
      return;
    }
    this.saving.set(true);
    this.dialogError.set(null);

    const id = this.isCreating()
      ? this.normalizeSlugInput(this.form.id || this.form.nameEn || this.form.name)
      : this.normalizeSlugInput(this.form.id);
    const payload: BrandPayload = {
      id,
      name: this.form.name.trim(),
      nameEn: this.form.nameEn.trim(),
      logo: this.form.logo.trim(),
      description: this.form.description.trim(),
      sortOrder: Number(this.form.sortOrder) || 1,
      enabled: this.form.enabled,
    };

    const request$ = this.isCreating()
      ? this.api.create(payload)
      : this.api.update(this.editingId()!, payload);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.closeDialog();
        this.reload();
      },
      error: (err: { error?: { message?: string } }) => {
        this.saving.set(false);
        this.dialogError.set(err?.error?.message || '儲存失敗');
      },
    });
  }

  private emptyForm(): BrandForm {
    return {
      id: '',
      name: '',
      nameEn: '',
      logo: '',
      description: '',
      sortOrder: 1,
      enabled: true,
    };
  }

  private initialOf(item: BrandItem): string {
    const source = (item.nameEn || item.id || item.name).trim();
    const letter = source.charAt(0).toUpperCase();
    return /[A-Z]/.test(letter) ? letter : '#';
  }

  private normalizeSlugInput(value: string): string {
    return this.toSlug(
      value
        .trim()
        .replace(/^\/+/, '')
        .replace(/^brand\//i, ''),
    );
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
