import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminBannersService } from '../../../services/admin-banners.service';
import { HomeBanner } from '../../mainland/models';

type EditorMode = 'list' | 'edit';

type BannerForm = {
  id: string;
  title: string;
  subtitle: string;
  buttonText: string;
  buttonLink: string;
  image: string;
  enabled: boolean;
  sortOrder: number;
};

@Component({
  selector: 'app-admin-banners',
  imports: [FormsModule],
  templateUrl: './admin-banners.html',
  styleUrl: './admin-banners.scss',
})
export class AdminBanners implements OnInit {
  private readonly bannersApi = inject(AdminBannersService);

  protected readonly banners = signal<HomeBanner[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly uploading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly mode = signal<EditorMode>('list');
  protected readonly selectedIds = signal<Set<string>>(new Set());
  protected readonly editingId = signal<string | null>(null);

  protected form: BannerForm = this.emptyForm();

  protected readonly bannerCount = computed(() => this.banners().length);
  protected readonly allSelected = computed(() => {
    const items = this.banners();
    return items.length > 0 && items.every((item) => this.selectedIds().has(item.id));
  });

  ngOnInit(): void {
    this.reload();
  }

  protected reload(): void {
    this.loading.set(true);
    this.error.set(null);
    this.bannersApi.list().subscribe({
      next: (items) => {
        this.banners.set(items);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('無法載入 Banner 列表');
        this.loading.set(false);
      },
    });
  }

  protected showList(): void {
    this.mode.set('list');
    this.editingId.set(null);
    this.error.set(null);
  }

  protected startCreate(): void {
    this.form = this.emptyForm();
    this.form.sortOrder = this.banners().length + 1;
    this.editingId.set(null);
    this.mode.set('edit');
    this.error.set(null);
  }

  protected startEdit(banner: HomeBanner): void {
    this.form = {
      id: banner.id,
      title: banner.title,
      subtitle: banner.subtitle || '',
      buttonText: banner.buttonText || '',
      buttonLink: banner.buttonLink || '',
      image: banner.image,
      enabled: banner.enabled,
      sortOrder: banner.sortOrder,
    };
    this.editingId.set(banner.id);
    this.mode.set('edit');
    this.error.set(null);
  }

  protected toggleSelectAll(checked: boolean): void {
    if (!checked) {
      this.selectedIds.set(new Set());
      return;
    }
    this.selectedIds.set(new Set(this.banners().map((item) => item.id)));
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

  protected toggleEnabled(banner: HomeBanner, enabled: boolean): void {
    this.bannersApi
      .update(banner.id, {
        title: banner.title,
        subtitle: banner.subtitle,
        buttonText: banner.buttonText,
        buttonLink: banner.buttonLink,
        image: banner.image,
        enabled,
        sortOrder: banner.sortOrder,
      })
      .subscribe({
        next: (updated) => {
          this.banners.update((items) =>
            items.map((item) => (item.id === updated.id ? updated : item)),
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

  protected duplicate(banner: HomeBanner): void {
    this.bannersApi.duplicate(banner.id).subscribe({
      next: () => this.reload(),
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '複製失敗');
      },
    });
  }

  protected remove(banner: HomeBanner): void {
    if (!confirm(`確定刪除「${banner.title}」？`)) {
      return;
    }
    this.bannersApi.remove(banner.id).subscribe({
      next: () => {
        if (this.editingId() === banner.id) {
          this.showList();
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
    this.bannersApi.uploadImage(file).subscribe({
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

  protected save(): void {
    this.saving.set(true);
    this.error.set(null);
    const payload = {
      title: this.form.title.trim(),
      subtitle: this.form.subtitle.trim(),
      buttonText: this.form.buttonText.trim(),
      buttonLink: this.form.buttonLink.trim(),
      image: this.form.image.trim(),
      enabled: this.form.enabled,
      sortOrder: Number(this.form.sortOrder) || 0,
    };

    const request$ = this.editingId()
      ? this.bannersApi.update(this.editingId()!, payload)
      : this.bannersApi.create(payload);

    request$.subscribe({
      next: (banner) => {
        this.saving.set(false);
        this.startEdit(banner);
        this.reload();
        this.mode.set('list');
      },
      error: (err: { error?: { message?: string } }) => {
        this.saving.set(false);
        this.error.set(err?.error?.message || '儲存失敗');
      },
    });
  }

  private emptyForm(): BannerForm {
    return {
      id: '',
      title: '',
      subtitle: '',
      buttonText: '立即購物',
      buttonLink: '/products',
      image: '',
      enabled: true,
      sortOrder: 1,
    };
  }
}
