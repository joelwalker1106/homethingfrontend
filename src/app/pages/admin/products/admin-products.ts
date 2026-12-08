import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminProductsService } from '../../../services/admin-products.service';
import { CatalogService } from '../../../services/catalog.service';
import {
  BrandItem,
  CategoryItem,
  FaqItem,
  FeatureCard,
  Product,
  ProductTab,
  SpecItem,
  UsageStep,
} from '../../mainland/models';

type EditorTab = 'basic' | 'images' | 'specs' | 'details' | 'seo';
type StatusFilter = 'all' | 'online' | 'offline';
type ListView = 'list' | 'category';

type ProductForm = {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  modelNumber: string;
  brand: string;
  image: string;
  images: string[];
  price: number;
  originalPrice: number | null;
  rating: number;
  reviewCount: number;
  badge: '' | 'hot' | 'new';
  tabs: Record<ProductTab, boolean>;
  summary: string;
  description: string;
  licenseNo: string;
  hidePrice: boolean;
  enabled: boolean;
  sortOrder: number;
  stockQty: number | null;
  stockUnlimited: boolean;
  seoTitle: string;
  seoDescription: string;
  inquiryNote: string;
  introTitle: string;
  introBody: string;
  introImage: string;
  introBulletsText: string;
  highlightsText: string;
  ctaBannerTitle: string;
  ctaBannerButton: string;
  specs: SpecItem[];
  usageSteps: UsageStep[];
  faqs: FaqItem[];
  featureCards: FeatureCard[];
};

@Component({
  selector: 'app-admin-products',
  imports: [FormsModule],
  templateUrl: './admin-products.html',
  styleUrl: './admin-products.scss',
})
export class AdminProducts implements OnInit {
  private readonly api = inject(AdminProductsService);
  private readonly catalog = inject(CatalogService);

  protected readonly brands = signal<BrandItem[]>([]);
  protected readonly editorTabs: { id: EditorTab; label: string }[] = [
    { id: 'basic', label: '基本資訊' },
    { id: 'images', label: '商品圖片' },
    { id: 'specs', label: '商品規格' },
    { id: 'details', label: '詳細說明' },
    { id: 'seo', label: 'SEO 設定' },
  ];

  protected readonly products = signal<Product[]>([]);
  protected readonly categories = signal<CategoryItem[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly uploading = signal(false);
  protected readonly busy = signal(false);
  protected readonly busyMessage = signal('處理中...');
  protected readonly error = signal<string | null>(null);
  protected readonly imageVersion = signal(0);
  private busyDepth = 0;
  protected readonly dialogOpen = signal(false);
  protected readonly isNew = signal(true);
  protected readonly editingId = signal<string | null>(null);
  protected readonly editorTab = signal<EditorTab>('basic');
  protected readonly listView = signal<ListView>('list');
  protected readonly keyword = signal('');
  protected readonly categoryFilter = signal('all');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly selectedIds = signal<Set<string>>(new Set());
  protected readonly pageSize = signal(10);
  protected readonly page = signal(1);
  protected readonly activeImageIndex = signal(0);

  protected form: ProductForm = this.emptyForm();

  protected readonly filteredProducts = computed(() => {
    const keyword = this.keyword().trim().toLowerCase();
    const category = this.categoryFilter();
    const status = this.statusFilter();

    return this.products().filter((product) => {
      if (category !== 'all' && product.category !== category) {
        return false;
      }
      const enabled = product.enabled !== false;
      if (status === 'online' && !enabled) {
        return false;
      }
      if (status === 'offline' && enabled) {
        return false;
      }
      if (!keyword) {
        return true;
      }
      return (
        product.name.toLowerCase().includes(keyword) ||
        product.id.toLowerCase().includes(keyword) ||
        (product.modelNumber || '').toLowerCase().includes(keyword)
      );
    });
  });

  protected readonly pagedProducts = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filteredProducts().slice(start, start + this.pageSize());
  });

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredProducts().length / this.pageSize())),
  );

  protected readonly itemCount = computed(() => this.filteredProducts().length);
  protected readonly allSelected = computed(() => {
    const list = this.pagedProducts();
    return list.length > 0 && list.every((item) => this.selectedIds().has(item.id));
  });
  protected readonly editorTitle = computed(() => (this.isNew() ? '新增商品' : '編輯商品'));
  protected readonly previewImages = computed(() => {
    this.imageVersion();
    return this.uniqueImages(
      this.form.images.length ? this.form.images : this.form.image ? [this.form.image] : [],
    );
  });

  ngOnInit(): void {
    this.catalog.getCategoriesManage().subscribe((categories) => this.categories.set(categories));
    this.catalog.getBrandsManage().subscribe((brands) => this.brands.set(brands));
    this.reload();
  }

  protected reload(): void {
    this.loading.set(true);
    this.error.set(null);
    this.beginBusy('載入商品中...');
    this.api.list().subscribe({
      next: (products) => {
        this.products.set(products);
        this.loading.set(false);
        this.endBusy();
      },
      error: () => {
        this.error.set('無法載入商品列表');
        this.loading.set(false);
        this.endBusy();
      },
    });
  }

  protected startCreate(): void {
    if (this.busy()) {
      return;
    }
    this.form = this.emptyForm();
    this.form.sortOrder = this.products().length + 1;
    this.isNew.set(true);
    this.editingId.set(null);
    this.editorTab.set('basic');
    this.activeImageIndex.set(0);
    this.touchImages();
    this.error.set(null);
    this.dialogOpen.set(true);
  }

  protected startEdit(product: Product): void {
    if (this.busy()) {
      return;
    }
    this.beginBusy('載入商品中...');
    this.api.get(product.id).subscribe({
      next: (full) => {
        this.form = this.fromProduct(full);
        this.isNew.set(false);
        this.editingId.set(full.id);
        this.editorTab.set('basic');
        this.activeImageIndex.set(0);
        this.touchImages();
        this.error.set(null);
        this.dialogOpen.set(true);
        this.endBusy();
      },
      error: () => {
        this.error.set('無法載入商品資料');
        this.endBusy();
      },
    });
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

  protected setListView(view: ListView): void {
    this.listView.set(view);
  }

  protected setEditorTab(tab: EditorTab): void {
    this.editorTab.set(tab);
  }

  protected setKeyword(value: string): void {
    this.keyword.set(value);
    this.page.set(1);
  }

  protected setCategoryFilter(value: string): void {
    this.categoryFilter.set(value);
    this.page.set(1);
  }

  protected setStatusFilter(value: string): void {
    this.statusFilter.set((value as StatusFilter) || 'all');
    this.page.set(1);
  }

  protected goPage(page: number): void {
    this.page.set(Math.min(this.totalPages(), Math.max(1, page)));
  }

  protected toggleSelectAll(checked: boolean): void {
    if (!checked) {
      this.selectedIds.set(new Set());
      return;
    }
    this.selectedIds.set(new Set(this.pagedProducts().map((item) => item.id)));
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

  protected formatPrice(value: number | undefined | null): string {
    if (value == null) {
      return '-';
    }
    return `$${Number(value).toLocaleString('en-US')}`;
  }

  protected productsByCategory(categoryId: string): Product[] {
    return this.filteredProducts().filter((product) => product.category === categoryId);
  }

  protected toggleEnabled(product: Product, enabled: boolean): void {
    if (this.busy()) {
      return;
    }
    this.beginBusy('更新狀態中...');
    this.api.get(product.id).subscribe({
      next: (full) => {
        const payload = this.toProduct({
          ...this.fromProduct(full),
          enabled,
        });
        this.api.update(product.id, payload).subscribe({
          next: (updated) => {
            this.products.update((list) =>
              list.map((row) => (row.id === updated.id ? updated : row)),
            );
            this.endBusy();
          },
          error: (err: { error?: { message?: string } }) => {
            this.error.set(err?.error?.message || '更新狀態失敗');
            this.endBusy();
          },
        });
      },
      error: () => {
        this.error.set('無法更新商品狀態');
        this.endBusy();
      },
    });
  }

  protected duplicate(product: Product): void {
    if (this.busy()) {
      return;
    }
    this.beginBusy('複製商品中...');
    this.api.duplicate(product.id).subscribe({
      next: () => {
        this.endBusy();
        this.reload();
      },
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '複製失敗');
        this.endBusy();
      },
    });
  }

  protected duplicateFromDialog(): void {
    const id = this.editingId();
    if (!id || this.busy()) {
      return;
    }
    this.beginBusy('複製商品中...');
    this.api.duplicate(id).subscribe({
      next: (product) => {
        this.products.update((list) => [product, ...list]);
        this.endBusy();
        this.startEdit(product);
      },
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '複製失敗');
        this.endBusy();
      },
    });
  }

  protected remove(product: Product): void {
    if (this.busy()) {
      return;
    }
    if (!confirm(`確定刪除「${product.name}」？`)) {
      return;
    }
    this.beginBusy('刪除商品中...');
    this.api.remove(product.id).subscribe({
      next: () => {
        if (this.editingId() === product.id) {
          this.closeDialog();
        }
        this.endBusy();
        this.reload();
      },
      error: (err: { error?: { message?: string } }) => {
        this.error.set(err?.error?.message || '刪除失敗');
        this.endBusy();
      },
    });
  }

  protected previewProduct(): void {
    const category = this.form.category;
    const id = this.form.id || this.editingId();
    if (!category || !id) {
      this.error.set('請先選擇分類並儲存商品後再預覽');
      return;
    }
    window.open(`/products/${category}/${id}`, '_blank', 'noopener');
  }

  protected onCoverSelected(event: Event): void {
    this.uploadSelected(event, (url) => {
      const images = this.uniqueImages([url, ...this.form.images, this.form.image]);
      this.form.images = images;
      this.form.image = url;
      this.activeImageIndex.set(0);
      this.touchImages();
    });
  }

  protected onGallerySelected(event: Event): void {
    this.uploadSelected(event, (url) => {
      const images = this.uniqueImages([...this.form.images, this.form.image, url]);
      this.form.images = images;
      if (!this.form.image) {
        this.form.image = url;
      }
      this.activeImageIndex.set(Math.max(0, images.indexOf(url)));
      this.touchImages();
    });
  }

  protected selectImage(index: number): void {
    this.activeImageIndex.set(index);
    const url = this.previewImages()[index];
    if (url) {
      this.form.image = url;
      this.touchImages();
    }
  }

  protected removeImage(index: number): void {
    const images = [...this.previewImages()];
    images.splice(index, 1);
    this.form.images = images;
    this.form.image = images[0] || '';
    this.activeImageIndex.set(0);
    this.touchImages();
  }

  protected addSpec(): void {
    this.form.specs = [...this.form.specs, { label: '', value: '' }];
  }

  protected removeSpec(index: number): void {
    this.form.specs = this.form.specs.filter((_, i) => i !== index);
  }

  protected addUsageStep(): void {
    this.form.usageSteps = [...this.form.usageSteps, { title: '', body: '' }];
  }

  protected removeUsageStep(index: number): void {
    this.form.usageSteps = this.form.usageSteps.filter((_, i) => i !== index);
  }

  protected addFaq(): void {
    this.form.faqs = [...this.form.faqs, { question: '', answer: '' }];
  }

  protected removeFaq(index: number): void {
    this.form.faqs = this.form.faqs.filter((_, i) => i !== index);
  }

  protected save(): void {
    if (this.busy()) {
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.beginBusy('儲存商品中...');

    if (!this.form.id.trim()) {
      this.form.id = this.slugify(this.form.modelNumber || this.form.name);
    }

    const payload = this.toProduct(this.form);
    const request$ = this.isNew()
      ? this.api.create(payload)
      : this.api.update(payload.id, payload);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.endBusy();
        this.closeDialog();
        this.reload();
      },
      error: (err: { error?: { message?: string } }) => {
        this.saving.set(false);
        this.endBusy();
        this.error.set(err?.error?.message || '儲存失敗');
      },
    });
  }

  private uploadSelected(event: Event, onSuccess: (url: string) => void): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || this.busy()) {
      return;
    }
    this.uploading.set(true);
    this.error.set(null);
    this.beginBusy('上傳圖片中...');
    this.api.uploadImage(file).subscribe({
      next: (result) => {
        onSuccess(result.url);
        this.uploading.set(false);
        this.endBusy();
        input.value = '';
      },
      error: (err: { error?: { message?: string } }) => {
        this.uploading.set(false);
        this.endBusy();
        this.error.set(err?.error?.message || '圖片上傳失敗');
        input.value = '';
      },
    });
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

  private touchImages(): void {
    this.imageVersion.update((value) => value + 1);
  }

  private uniqueImages(urls: string[]): string[] {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const raw of urls) {
      const url = raw.trim();
      if (!url || seen.has(url)) {
        continue;
      }
      seen.add(url);
      result.push(url);
    }
    return result;
  }

  private slugify(value: string): string {
    const slug = value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return slug || `product-${Date.now().toString(36)}`;
  }

  private emptyForm(): ProductForm {
    return {
      id: '',
      name: '',
      category: '',
      categoryLabel: '',
      modelNumber: '',
      brand: '',
      image: '',
      images: [],
      price: 0,
      originalPrice: null,
      rating: 0,
      reviewCount: 0,
      badge: '',
      tabs: { hot: false, new: false, sale: false },
      summary: '',
      description: '',
      licenseNo: '',
      hidePrice: true,
      enabled: true,
      sortOrder: 1,
      stockQty: null,
      stockUnlimited: true,
      seoTitle: '',
      seoDescription: '',
      inquiryNote: '醫療器材商品資訊與購買方式，歡迎洽詢專人。',
      introTitle: '產品介紹',
      introBody: '',
      introImage: '',
      introBulletsText: '',
      highlightsText: '',
      ctaBannerTitle: '為家人的健康，找到合適的照護用品',
      ctaBannerButton: '聯絡我們',
      specs: [],
      usageSteps: [],
      faqs: [],
      featureCards: [],
    };
  }

  private fromProduct(product: Product): ProductForm {
    const images = this.uniqueImages(
      product.images?.length ? product.images : product.image ? [product.image] : [],
    );
    return {
      id: product.id,
      name: product.name,
      category: product.category || '',
      categoryLabel: product.categoryLabel || '',
      modelNumber: product.modelNumber || '',
      brand: product.brand || '',
      image: product.image || images[0] || '',
      images,
      price: product.price,
      originalPrice: product.originalPrice ?? null,
      rating: product.rating,
      reviewCount: product.reviewCount,
      badge: (product.badge as '' | 'hot' | 'new') || '',
      tabs: {
        hot: product.tabs.includes('hot'),
        new: product.tabs.includes('new'),
        sale: product.tabs.includes('sale'),
      },
      summary: product.summary || '',
      description: product.description || '',
      licenseNo: product.licenseNo || '',
      hidePrice: product.hidePrice !== false,
      enabled: product.enabled !== false,
      sortOrder: product.sortOrder ?? 0,
      stockQty: product.stockQty ?? null,
      stockUnlimited: product.stockUnlimited !== false,
      seoTitle: product.seoTitle || '',
      seoDescription: product.seoDescription || '',
      inquiryNote: product.inquiryNote || '',
      introTitle: product.introTitle || '',
      introBody: product.introBody || '',
      introImage: product.introImage || '',
      introBulletsText: (product.introBullets || []).join('\n'),
      highlightsText: (product.highlights || []).join('\n'),
      ctaBannerTitle: product.ctaBannerTitle || '',
      ctaBannerButton: product.ctaBannerButton || '',
      specs: product.specs?.length ? product.specs.map((item) => ({ ...item })) : [],
      usageSteps: product.usageSteps?.length
        ? product.usageSteps.map((item) => ({ ...item }))
        : [],
      faqs: product.faqs?.length ? product.faqs.map((item) => ({ ...item })) : [],
      featureCards: product.featureCards?.length
        ? product.featureCards.map((item) => ({ ...item }))
        : [],
    };
  }

  private toProduct(form: ProductForm): Product {
    const images = this.uniqueImages(
      form.images.length ? form.images : form.image ? [form.image] : [],
    );
    const tabs = (Object.keys(form.tabs) as ProductTab[]).filter((tab) => form.tabs[tab]);

    return {
      id: form.id.trim(),
      name: form.name.trim(),
      image: form.image.trim() || images[0] || '',
      images,
      price: Number(form.price) || 0,
      originalPrice: form.originalPrice == null ? undefined : Number(form.originalPrice),
      rating: Number(form.rating) || 0,
      reviewCount: Number(form.reviewCount) || 0,
      badge: form.badge || undefined,
      tabs,
      category: form.category,
      categoryLabel: form.categoryLabel.trim() || undefined,
      modelNumber: form.modelNumber.trim() || undefined,
      brand: form.brand.trim() || undefined,
      summary: form.summary.trim() || form.name.trim(),
      description: form.description.trim() || form.summary.trim() || form.name.trim(),
      licenseNo: form.licenseNo.trim() || undefined,
      hidePrice: form.hidePrice,
      enabled: form.enabled,
      sortOrder: Number(form.sortOrder) || 0,
      stockQty: form.stockUnlimited ? null : Number(form.stockQty) || 0,
      stockUnlimited: form.stockUnlimited,
      seoTitle: form.seoTitle.trim() || undefined,
      seoDescription: form.seoDescription.trim() || undefined,
      inquiryNote: form.inquiryNote.trim() || undefined,
      introTitle: form.introTitle.trim() || undefined,
      introBody: form.introBody.trim() || undefined,
      introImage: form.introImage.trim() || undefined,
      introBullets: form.introBulletsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      highlights: form.highlightsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      ctaBannerTitle: form.ctaBannerTitle.trim() || undefined,
      ctaBannerButton: form.ctaBannerButton.trim() || undefined,
      specs: form.specs.filter((item) => item.label.trim() && item.value.trim()),
      usageSteps: form.usageSteps.filter((item) => item.title.trim() && item.body.trim()),
      faqs: form.faqs.filter((item) => item.question.trim() && item.answer.trim()),
      featureCards: form.featureCards.filter(
        (item) => item.title.trim() && item.description.trim(),
      ),
    };
  }
}
