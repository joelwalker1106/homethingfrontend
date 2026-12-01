import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AdminMediaService,
  MediaAsset,
  MediaFolder,
  MediaStats,
} from '../../../services/admin-media.service';

type ViewMode = 'grid' | 'list';
type SortMode = 'newest' | 'oldest' | 'name' | 'size';

@Component({
  selector: 'app-admin-media',
  imports: [FormsModule],
  templateUrl: './admin-media.html',
  styleUrl: './admin-media.scss',
})
export class AdminMedia implements OnInit {
  private readonly api = inject(AdminMediaService);

  protected readonly folders = signal<MediaFolder[]>([]);
  protected readonly assets = signal<MediaAsset[]>([]);
  protected readonly stats = signal<MediaStats | null>(null);
  protected readonly selectedFolderId = signal<string | null>(null);
  protected readonly selectedIds = signal<Set<string>>(new Set());
  protected readonly activeId = signal<string | null>(null);
  protected readonly keyword = signal('');
  protected readonly typeFilter = signal('all');
  protected readonly sort = signal<SortMode>('newest');
  protected readonly viewMode = signal<ViewMode>('grid');
  protected readonly page = signal(1);
  protected readonly pageSize = signal(12);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly busyMessage = signal('處理中...');
  protected readonly error = signal<string | null>(null);
  private busyDepth = 0;

  protected readonly folderDialogOpen = signal(false);
  protected readonly editDialogOpen = signal(false);
  protected readonly moveDialogOpen = signal(false);
  protected readonly tagsDialogOpen = signal(false);

  protected folderName = '';
  protected editForm = {
    id: '',
    filename: '',
    folderId: '',
    description: '',
    tagsText: '',
  };
  protected moveFolderId = '';
  protected tagsText = '';

  protected readonly totalCount = computed(
    () => this.folders().reduce((sum, folder) => sum + folder.count, 0),
  );

  protected readonly pagedAssets = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.assets().slice(start, start + this.pageSize());
  });

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.assets().length / this.pageSize())),
  );

  protected readonly selectedCount = computed(() => this.selectedIds().size);

  protected readonly activeAsset = computed(() => {
    const id = this.activeId();
    return this.assets().find((item) => item.id === id) || null;
  });

  protected readonly usagePercent = computed(() => {
    const stats = this.stats();
    if (!stats?.quotaBytes) {
      return 0;
    }
    return Math.min(100, Math.round((stats.usedBytes / stats.quotaBytes) * 100));
  });

  ngOnInit(): void {
    this.reloadAll();
  }

  protected reloadAll(): void {
    this.loading.set(true);
    this.error.set(null);
    this.beginBusy('載入媒體庫...');
    this.api.listFolders().subscribe({
      next: (folders) => {
        this.folders.set(folders);
        this.api.stats().subscribe({
          next: (stats) => {
            this.stats.set(stats);
            this.reloadAssets({ keepBusy: true });
          },
          error: () => {
            this.error.set('無法載入用量資訊');
            this.loading.set(false);
            this.endBusy();
          },
        });
      },
      error: () => {
        this.error.set('無法載入媒體資料夾');
        this.loading.set(false);
        this.endBusy();
      },
    });
  }

  protected reloadAssets(options: { keepBusy?: boolean } = {}): void {
    if (!options.keepBusy) {
      this.beginBusy('載入檔案中...');
    }
    this.api
      .list({
        folderId: this.selectedFolderId() || undefined,
        keyword: this.keyword().trim() || undefined,
        type: this.typeFilter(),
        sort: this.sort(),
      })
      .subscribe({
        next: (assets) => {
          this.assets.set(assets);
          this.page.set(1);
          if (this.activeId() && !assets.some((item) => item.id === this.activeId())) {
            this.activeId.set(assets[0]?.id || null);
          } else if (!this.activeId() && assets[0]) {
            this.activeId.set(assets[0].id);
          }
          this.loading.set(false);
          this.endBusy();
        },
        error: () => {
          this.error.set('無法載入媒體檔案');
          this.loading.set(false);
          this.endBusy();
        },
      });
  }

  protected selectFolder(folderId: string | null): void {
    this.selectedFolderId.set(folderId);
    this.selectedIds.set(new Set());
    this.reloadAssets();
  }

  protected setKeyword(value: string): void {
    this.keyword.set(value);
    this.reloadAssets();
  }

  protected setTypeFilter(value: string): void {
    this.typeFilter.set(value);
    this.reloadAssets();
  }

  protected setSort(value: string): void {
    this.sort.set((value as SortMode) || 'newest');
    this.reloadAssets();
  }

  protected setView(mode: ViewMode): void {
    this.viewMode.set(mode);
  }

  protected goPage(page: number): void {
    this.page.set(Math.min(this.totalPages(), Math.max(1, page)));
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

  protected selectAsset(asset: MediaAsset): void {
    this.activeId.set(asset.id);
  }

  protected onUpload(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || this.busy()) {
      return;
    }
    const folderId =
      this.selectedFolderId() ||
      this.folders().find((folder) => folder.slug === 'others')?.id ||
      this.folders()[0]?.id;
    if (!folderId) {
      this.error.set('請先建立資料夾');
      return;
    }
    this.beginBusy('上傳檔案中...');
    this.api.upload(file, folderId).subscribe({
      next: (asset) => {
        this.endBusy();
        input.value = '';
        this.activeId.set(asset.id);
        this.reloadAll();
      },
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '上傳失敗');
        this.endBusy();
        input.value = '';
      },
    });
  }

  protected openFolderDialog(): void {
    this.folderName = '';
    this.folderDialogOpen.set(true);
  }

  protected closeFolderDialog(): void {
    this.folderDialogOpen.set(false);
  }

  protected saveFolder(): void {
    const name = this.folderName.trim();
    if (!name || this.busy()) {
      return;
    }
    this.beginBusy('建立資料夾中...');
    this.api.createFolder({ name }).subscribe({
      next: (folder) => {
        this.endBusy();
        this.closeFolderDialog();
        this.selectedFolderId.set(folder.id);
        this.reloadAll();
      },
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '建立資料夾失敗');
        this.endBusy();
      },
    });
  }

  protected openEditDialog(asset?: MediaAsset | null): void {
    const target = asset || this.activeAsset();
    if (!target) {
      return;
    }
    this.editForm = {
      id: target.id,
      filename: target.filename,
      folderId: target.folderId,
      description: target.description,
      tagsText: target.tags.join(', '),
    };
    this.editDialogOpen.set(true);
  }

  protected closeEditDialog(): void {
    this.editDialogOpen.set(false);
  }

  protected saveEdit(): void {
    if (this.busy()) {
      return;
    }
    this.beginBusy('儲存中...');
    this.api
      .update(this.editForm.id, {
        filename: this.editForm.filename.trim(),
        folderId: this.editForm.folderId,
        description: this.editForm.description,
        tags: this.parseTags(this.editForm.tagsText),
      })
      .subscribe({
        next: () => {
          this.endBusy();
          this.closeEditDialog();
          this.reloadAll();
        },
        error: (err: { error?: { message?: string } }) => {
          this.error.set(err?.error?.message || '儲存失敗');
          this.endBusy();
        },
      });
  }

  protected openMoveDialog(): void {
    if (!this.selectedCount() && !this.activeId()) {
      return;
    }
    this.moveFolderId = this.selectedFolderId() || this.folders()[0]?.id || '';
    this.moveDialogOpen.set(true);
  }

  protected closeMoveDialog(): void {
    this.moveDialogOpen.set(false);
  }

  protected confirmMove(): void {
    const ids = this.idsForBatch();
    if (!ids.length || !this.moveFolderId || this.busy()) {
      return;
    }
    this.beginBusy('移動檔案中...');
    this.api.move(ids, this.moveFolderId).subscribe({
      next: () => {
        this.endBusy();
        this.closeMoveDialog();
        this.selectedIds.set(new Set());
        this.reloadAll();
      },
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '移動失敗');
        this.endBusy();
      },
    });
  }

  protected openTagsDialog(): void {
    if (!this.selectedCount() && !this.activeId()) {
      return;
    }
    const first = this.activeAsset();
    this.tagsText = first?.tags.join(', ') || '';
    this.tagsDialogOpen.set(true);
  }

  protected closeTagsDialog(): void {
    this.tagsDialogOpen.set(false);
  }

  protected confirmTags(): void {
    const ids = this.idsForBatch();
    const tags = this.parseTags(this.tagsText);
    if (!ids.length || this.busy()) {
      return;
    }
    this.beginBusy('更新標籤中...');
    let pending = ids.length;
    let failed = false;
    for (const id of ids) {
      this.api.update(id, { tags }).subscribe({
        next: () => {
          pending -= 1;
          if (pending === 0) {
            this.endBusy();
            this.closeTagsDialog();
            this.reloadAll();
          }
        },
        error: () => {
          failed = true;
          pending -= 1;
          if (pending === 0) {
            this.endBusy();
            this.error.set(failed ? '部分標籤更新失敗' : null);
            this.reloadAll();
          }
        },
      });
    }
  }

  protected deleteSelected(asset?: MediaAsset | null): void {
    const ids = asset ? [asset.id] : this.idsForBatch();
    if (!ids.length || this.busy()) {
      return;
    }
    if (!confirm(`確定刪除 ${ids.length} 個檔案？`)) {
      return;
    }
    this.beginBusy('刪除檔案中...');
    this.api.remove(ids).subscribe({
      next: () => {
        this.endBusy();
        this.selectedIds.set(new Set());
        if (asset && this.activeId() === asset.id) {
          this.activeId.set(null);
        }
        this.reloadAll();
      },
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '刪除失敗');
        this.endBusy();
      },
    });
  }

  protected downloadSelected(): void {
    const ids = this.idsForBatch();
    const targets = this.assets().filter((item) => ids.includes(item.id));
    for (const item of targets) {
      window.open(item.url, '_blank', 'noopener');
    }
  }

  protected formatSize(bytes: number): string {
    if (bytes < 1024) {
      return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
      return `${Math.round(bytes / 1024)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  protected formatResolution(asset: MediaAsset): string {
    if (asset.width && asset.height) {
      return `${asset.width} × ${asset.height}`;
    }
    return '-';
  }

  protected typeLabel(contentType: string): string {
    if (contentType.includes('jpeg')) {
      return 'JPEG';
    }
    if (contentType.includes('png')) {
      return 'PNG';
    }
    if (contentType.includes('webp')) {
      return 'WebP';
    }
    if (contentType.includes('gif')) {
      return 'GIF';
    }
    if (contentType.includes('svg')) {
      return 'SVG';
    }
    return contentType || '-';
  }

  private idsForBatch(): string[] {
    const selected = [...this.selectedIds()];
    if (selected.length) {
      return selected;
    }
    return this.activeId() ? [this.activeId()!] : [];
  }

  private parseTags(value: string): string[] {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }

  private beginBusy(message: string): void {
    this.busyDepth += 1;
    this.busyMessage.set(message);
    this.busy.set(true);
  }

  private endBusy(): void {
    this.busyDepth = Math.max(0, this.busyDepth - 1);
    if (this.busyDepth === 0) {
      this.busy.set(false);
    }
  }
}
