import {
  AfterViewInit,
  Component,
  computed,
  ElementRef,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminNewsService } from '../../../services/admin-news.service';
import { NewsArticle, NewsCategory } from '../../mainland/models';

type NewsForm = {
  id: string;
  title: string;
  category: NewsCategory;
  image: string;
  content: string;
  excerpt: string;
  publishedAt: string;
  enabled: boolean;
  sortOrder: number;
};

type StatusFilter = 'all' | 'published' | 'draft';

@Component({
  selector: 'app-admin-news',
  imports: [FormsModule],
  templateUrl: './admin-news.html',
  styleUrl: './admin-news.scss',
})
export class AdminNews implements OnInit, AfterViewInit {
  private readonly api = inject(AdminNewsService);
  private readonly editorRef = viewChild<ElementRef<HTMLDivElement>>('editor');

  protected readonly categories: NewsCategory[] = [
    '衛教知識',
    '門市公告',
    '選購指南',
    '健康生活',
  ];

  protected readonly items = signal<NewsArticle[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly uploading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly editingId = signal<string | null>(null);
  protected readonly dialogOpen = signal(false);
  protected readonly selectedIds = signal<Set<string>>(new Set());
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly keyword = signal('');
  protected readonly pageSize = signal(10);
  protected readonly page = signal(1);

  protected form: NewsForm = this.emptyForm();

  protected readonly filteredItems = computed(() => {
    const keyword = this.keyword().trim().toLowerCase();
    const status = this.statusFilter();
    return this.items().filter((item) => {
      if (status === 'published' && !item.enabled) {
        return false;
      }
      if (status === 'draft' && item.enabled) {
        return false;
      }
      if (!keyword) {
        return true;
      }
      return (
        item.title.toLowerCase().includes(keyword) ||
        item.excerpt.toLowerCase().includes(keyword) ||
        item.content.toLowerCase().includes(keyword)
      );
    });
  });

  protected readonly pagedItems = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filteredItems().slice(start, start + this.pageSize());
  });

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredItems().length / this.pageSize())),
  );

  protected readonly itemCount = computed(() => this.filteredItems().length);
  protected readonly allSelected = computed(() => {
    const list = this.pagedItems();
    return list.length > 0 && list.every((item) => this.selectedIds().has(item.id));
  });
  protected readonly editorTitle = computed(() =>
    this.editingId() ? '編輯最新消息' : '新增最新消息',
  );

  ngOnInit(): void {
    this.reload();
  }

  ngAfterViewInit(): void {
    this.syncEditor();
  }

  protected reload(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.list().subscribe({
      next: (items) => {
        this.items.set(items);
        this.loading.set(false);
        if (this.dialogOpen()) {
          this.queueEditorSync();
        }
      },
      error: () => {
        this.error.set('無法載入最新消息');
        this.loading.set(false);
      },
    });
  }

  protected startCreate(): void {
    this.form = this.emptyForm();
    this.form.sortOrder = this.items().length + 1;
    this.editingId.set(null);
    this.error.set(null);
    this.dialogOpen.set(true);
    this.queueEditorSync();
  }

  protected startEdit(item: NewsArticle): void {
    this.form = {
      id: item.id,
      title: item.title,
      category: item.category,
      image: item.image,
      content: item.content,
      excerpt: item.excerpt,
      publishedAt: item.publishedAt,
      enabled: item.enabled,
      sortOrder: item.sortOrder,
    };
    this.editingId.set(item.id);
    this.error.set(null);
    this.dialogOpen.set(true);
    this.queueEditorSync();
  }

  protected closeDialog(): void {
    this.dialogOpen.set(false);
    this.editingId.set(null);
    this.form = this.emptyForm();
  }

  protected onDialogBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeDialog();
    }
  }

  protected toggleSelectAll(checked: boolean): void {
    if (!checked) {
      this.selectedIds.set(new Set());
      return;
    }
    this.selectedIds.set(new Set(this.pagedItems().map((item) => item.id)));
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

  protected toggleEnabled(item: NewsArticle, enabled: boolean): void {
    this.api
      .update(item.id, {
        title: item.title,
        category: item.category,
        image: item.image,
        content: item.content,
        excerpt: item.excerpt,
        publishedAt: item.publishedAt,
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

  protected duplicate(item: NewsArticle): void {
    this.api.duplicate(item.id).subscribe({
      next: () => this.reload(),
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '複製失敗');
      },
    });
  }

  protected remove(item: NewsArticle): void {
    if (!confirm(`確定刪除「${item.title}」？`)) {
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

  protected applyFormat(command: string, value?: string): void {
    document.execCommand(command, false, value);
    this.captureEditor();
  }

  protected insertLink(): void {
    const url = window.prompt('請輸入連結');
    if (!url) {
      return;
    }
    this.applyFormat('createLink', url);
  }

  protected onEditorInput(): void {
    this.captureEditor();
  }

  protected cancelEdit(): void {
    this.closeDialog();
  }

  protected save(): void {
    this.captureEditor();
    this.saving.set(true);
    this.error.set(null);
    const payload = {
      title: this.form.title.trim(),
      category: this.form.category,
      image: this.form.image.trim(),
      content: this.form.content,
      excerpt: this.form.excerpt.trim(),
      publishedAt: this.form.publishedAt.trim(),
      enabled: this.form.enabled,
      sortOrder: Number(this.form.sortOrder) || 0,
    };

    const request$ = this.editingId()
      ? this.api.update(this.editingId()!, payload)
      : this.api.create(payload);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.closeDialog();
        this.reload();
      },
      error: (err: { error?: { message?: string } }) => {
        this.saving.set(false);
        this.error.set(err?.error?.message || '儲存失敗');
      },
    });
  }

  protected setStatusFilter(value: string): void {
    this.statusFilter.set((value as StatusFilter) || 'all');
    this.page.set(1);
  }

  protected setKeyword(value: string): void {
    this.keyword.set(value);
    this.page.set(1);
  }

  protected goPage(page: number): void {
    this.page.set(Math.min(this.totalPages(), Math.max(1, page)));
  }

  protected categoryClass(category: NewsCategory): string {
    switch (category) {
      case '衛教知識':
        return 'tag--blue';
      case '門市公告':
        return 'tag--orange';
      case '選購指南':
        return 'tag--purple';
      default:
        return 'tag--green';
    }
  }

  private queueEditorSync(): void {
    setTimeout(() => this.syncEditor(), 0);
  }

  private syncEditor(): void {
    const editor = this.editorRef()?.nativeElement;
    if (!editor) {
      return;
    }
    editor.innerHTML = this.form.content || '';
  }

  private captureEditor(): void {
    const editor = this.editorRef()?.nativeElement;
    if (!editor) {
      return;
    }
    this.form.content = editor.innerHTML;
  }

  private emptyForm(): NewsForm {
    const now = new Date();
    const publishedAt = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    return {
      id: '',
      title: '',
      category: '衛教知識',
      image: '',
      content: '',
      excerpt: '',
      publishedAt,
      enabled: true,
      sortOrder: 1,
    };
  }
}
