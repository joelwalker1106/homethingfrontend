import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminSettingsService } from '../../../services/admin-settings.service';
import {
  SiteFooterColumn,
  SiteFooterLink,
  SiteSettings,
  SiteSocialLink,
} from '../../mainland/models';

type SettingsTab = 'basic' | 'contact' | 'social' | 'seo' | 'footer' | 'other';

const emptySettings = (): SiteSettings => ({
  siteName: '',
  siteSubtitle: '',
  siteDescription: '',
  logoLight: '',
  logoDark: '',
  favicon: '',
  primaryColor: '#F96232',
  secondaryColor: '#2A3140',
  online: true,
  defaultLanguage: 'zh-TW',
  timezone: 'Asia/Taipei',
  contactPhone: '',
  contactEmail: '',
  contactAddress: '',
  businessHours: '',
  lineId: '',
  socialLinks: [],
  seoTitle: '',
  seoDescription: '',
  seoKeywords: '',
  footerCopyright: '',
  footerColumns: [],
  googleAnalyticsId: '',
  maintenanceMessage: '',
});

@Component({
  selector: 'app-admin-settings',
  imports: [FormsModule],
  templateUrl: './admin-settings.html',
  styleUrl: './admin-settings.scss',
})
export class AdminSettings implements OnInit {
  private readonly api = inject(AdminSettingsService);

  protected readonly tabs: { id: SettingsTab; label: string }[] = [
    { id: 'basic', label: '基本設定' },
    { id: 'contact', label: '聯絡資訊' },
    { id: 'social', label: '社群連結' },
    { id: 'seo', label: 'SEO 設定' },
    { id: 'footer', label: '頁尾設定' },
    { id: 'other', label: '其他設定' },
  ];

  protected readonly languages = [
    { value: 'zh-TW', label: '繁體中文' },
    { value: 'en', label: 'English' },
  ];

  protected readonly timezones = [
    { value: 'Asia/Taipei', label: '台北 (UTC+8)' },
    { value: 'Asia/Tokyo', label: '東京 (UTC+9)' },
    { value: 'UTC', label: 'UTC' },
  ];

  protected readonly platforms = [
    { value: 'facebook', label: 'Facebook' },
    { value: 'instagram', label: 'Instagram' },
    { value: 'line', label: 'LINE' },
    { value: 'youtube', label: 'YouTube' },
    { value: 'other', label: '其他' },
  ];

  protected readonly activeTab = signal<SettingsTab>('basic');
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly busyMessage = signal('處理中...');
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);
  protected readonly dirty = signal(false);

  protected readonly socialDialogOpen = signal(false);
  protected readonly footerLinkDialogOpen = signal(false);
  protected readonly footerColumnDialogOpen = signal(false);
  protected readonly editingSocialId = signal<string | null>(null);
  protected readonly editingFooterColumnId = signal<string | null>(null);
  protected readonly editingFooterLinkId = signal<string | null>(null);

  protected form: SiteSettings = emptySettings();
  protected socialForm = this.emptySocial();
  protected columnForm = { id: '', title: '' };
  protected linkForm = { id: '', label: '', url: '' };

  protected readonly socialDialogTitle = computed(() =>
    this.editingSocialId() ? '編輯社群連結' : '新增社群連結',
  );
  protected readonly columnDialogTitle = computed(() =>
    this.editingFooterColumnId() ? '編輯頁尾欄位' : '新增頁尾欄位',
  );
  protected readonly linkDialogTitle = computed(() =>
    this.editingFooterLinkId() ? '編輯頁尾連結' : '新增頁尾連結',
  );

  ngOnInit(): void {
    this.reload();
  }

  protected setTab(tab: SettingsTab): void {
    this.activeTab.set(tab);
  }

  protected markDirty(): void {
    this.dirty.set(true);
    this.success.set(null);
  }

  protected reload(): void {
    this.loading.set(true);
    this.error.set(null);
    this.beginBusy('載入設定中...');
    this.api.get().subscribe({
      next: (settings) => {
        this.form = structuredClone(settings);
        this.dirty.set(false);
        this.loading.set(false);
        this.endBusy();
      },
      error: () => {
        this.error.set('無法載入網站設定');
        this.loading.set(false);
        this.endBusy();
      },
    });
  }

  protected cancel(): void {
    if (this.dirty() && !confirm('確定放棄未儲存的變更？')) {
      return;
    }
    this.reload();
  }

  protected save(): void {
    if (this.busy()) {
      return;
    }
    this.beginBusy('儲存設定中...');
    this.error.set(null);
    this.success.set(null);
    this.api.save(this.form).subscribe({
      next: (settings) => {
        this.form = structuredClone(settings);
        this.dirty.set(false);
        this.success.set('設定已儲存');
        this.endBusy();
      },
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '儲存失敗');
        this.endBusy();
      },
    });
  }

  protected onUpload(
    event: Event,
    field: 'logoLight' | 'logoDark' | 'favicon',
  ): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || this.busy()) {
      return;
    }
    this.beginBusy('上傳圖片中...');
    this.api.uploadImage(file).subscribe({
      next: (result) => {
        this.form[field] = result.url;
        this.markDirty();
        this.endBusy();
        input.value = '';
      },
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '圖片上傳失敗');
        this.endBusy();
        input.value = '';
      },
    });
  }

  protected clearImage(field: 'logoLight' | 'logoDark' | 'favicon'): void {
    this.form[field] = '';
    this.markDirty();
  }

  protected startCreateSocial(): void {
    this.editingSocialId.set(null);
    this.socialForm = this.emptySocial();
    this.socialDialogOpen.set(true);
  }

  protected startEditSocial(item: SiteSocialLink): void {
    this.editingSocialId.set(item.id);
    this.socialForm = { ...item };
    this.socialDialogOpen.set(true);
  }

  protected closeSocialDialog(): void {
    this.socialDialogOpen.set(false);
    this.editingSocialId.set(null);
  }

  protected saveSocial(): void {
    const label = this.socialForm.label.trim();
    const url = this.socialForm.url.trim();
    if (!label || !url) {
      this.error.set('請填寫社群名稱與連結');
      return;
    }
    const next: SiteSocialLink = {
      ...this.socialForm,
      id: this.editingSocialId() || `social-${Date.now().toString(36)}`,
      label,
      url,
      platform: this.socialForm.platform || 'other',
    };
    if (this.editingSocialId()) {
      this.form.socialLinks = this.form.socialLinks.map((item) =>
        item.id === next.id ? next : item,
      );
    } else {
      this.form.socialLinks = [...this.form.socialLinks, next];
    }
    this.markDirty();
    this.closeSocialDialog();
  }

  protected removeSocial(item: SiteSocialLink): void {
    if (!confirm(`確定刪除「${item.label}」？`)) {
      return;
    }
    this.form.socialLinks = this.form.socialLinks.filter((row) => row.id !== item.id);
    this.markDirty();
  }

  protected startCreateColumn(): void {
    this.editingFooterColumnId.set(null);
    this.columnForm = { id: '', title: '' };
    this.footerColumnDialogOpen.set(true);
  }

  protected startEditColumn(column: SiteFooterColumn): void {
    this.editingFooterColumnId.set(column.id);
    this.columnForm = { id: column.id, title: column.title };
    this.footerColumnDialogOpen.set(true);
  }

  protected closeColumnDialog(): void {
    this.footerColumnDialogOpen.set(false);
    this.editingFooterColumnId.set(null);
  }

  protected saveColumn(): void {
    const title = this.columnForm.title.trim();
    if (!title) {
      this.error.set('請填寫欄位標題');
      return;
    }
    if (this.editingFooterColumnId()) {
      this.form.footerColumns = this.form.footerColumns.map((column) =>
        column.id === this.editingFooterColumnId() ? { ...column, title } : column,
      );
    } else {
      this.form.footerColumns = [
        ...this.form.footerColumns,
        {
          id: `footer-${Date.now().toString(36)}`,
          title,
          links: [],
        },
      ];
    }
    this.markDirty();
    this.closeColumnDialog();
  }

  protected removeColumn(column: SiteFooterColumn): void {
    if (!confirm(`確定刪除欄位「${column.title}」？`)) {
      return;
    }
    this.form.footerColumns = this.form.footerColumns.filter((row) => row.id !== column.id);
    this.markDirty();
  }

  protected startCreateLink(columnId: string): void {
    this.editingFooterColumnId.set(columnId);
    this.editingFooterLinkId.set(null);
    this.linkForm = { id: '', label: '', url: '' };
    this.footerLinkDialogOpen.set(true);
  }

  protected startEditLink(columnId: string, link: SiteFooterLink): void {
    this.editingFooterColumnId.set(columnId);
    this.editingFooterLinkId.set(link.id);
    this.linkForm = { ...link };
    this.footerLinkDialogOpen.set(true);
  }

  protected closeLinkDialog(): void {
    this.footerLinkDialogOpen.set(false);
    this.editingFooterLinkId.set(null);
  }

  protected saveLink(): void {
    const columnId = this.editingFooterColumnId();
    const label = this.linkForm.label.trim();
    const url = this.linkForm.url.trim();
    if (!columnId || !label || !url) {
      this.error.set('請填寫連結名稱與網址');
      return;
    }
    const next: SiteFooterLink = {
      id: this.editingFooterLinkId() || `flink-${Date.now().toString(36)}`,
      label,
      url,
    };
    this.form.footerColumns = this.form.footerColumns.map((column) => {
      if (column.id !== columnId) {
        return column;
      }
      if (this.editingFooterLinkId()) {
        return {
          ...column,
          links: column.links.map((link) => (link.id === next.id ? next : link)),
        };
      }
      return { ...column, links: [...column.links, next] };
    });
    this.markDirty();
    this.closeLinkDialog();
  }

  protected removeLink(columnId: string, link: SiteFooterLink): void {
    if (!confirm(`確定刪除「${link.label}」？`)) {
      return;
    }
    this.form.footerColumns = this.form.footerColumns.map((column) =>
      column.id === columnId
        ? { ...column, links: column.links.filter((row) => row.id !== link.id) }
        : column,
    );
    this.markDirty();
  }

  private emptySocial(): SiteSocialLink {
    return {
      id: '',
      platform: 'facebook',
      label: '',
      url: '',
      enabled: true,
    };
  }

  private beginBusy(message: string): void {
    this.busyMessage.set(message);
    this.busy.set(true);
  }

  private endBusy(): void {
    this.busy.set(false);
  }
}
