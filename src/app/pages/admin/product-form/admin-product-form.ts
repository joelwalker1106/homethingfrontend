import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AdminProductsService } from '../../../services/admin-products.service';
import { CatalogService } from '../../../services/catalog.service';
import {
  CategoryItem,
  FaqItem,
  FeatureCard,
  Product,
  ProductTab,
  SpecItem,
  UsageStep,
} from '../../mainland/models';

type FormModel = {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  modelNumber: string;
  image: string;
  imagesText: string;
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
  selector: 'app-admin-product-form',
  imports: [FormsModule, RouterLink],
  templateUrl: './admin-product-form.html',
  styleUrl: './admin-product-form.scss',
})
export class AdminProductForm implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly adminProducts = inject(AdminProductsService);
  private readonly catalog = inject(CatalogService);

  protected readonly isNew = signal(true);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);
  protected readonly categories = signal<CategoryItem[]>([]);

  protected form: FormModel = this.emptyForm();

  ngOnInit(): void {
    const productId = this.route.snapshot.paramMap.get('productId');
    this.catalog.getCategoriesManage().subscribe((categories) => this.categories.set(categories));

    if (!productId || productId === 'new') {
      this.isNew.set(true);
      this.loading.set(false);
      return;
    }

    this.isNew.set(false);
    this.adminProducts.get(productId).subscribe({
      next: (product) => {
        this.form = this.fromProduct(product);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('找不到這個商品');
        this.loading.set(false);
      },
    });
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

  protected addFeatureCard(): void {
    this.form.featureCards = [
      ...this.form.featureCards,
      { iconKey: 'home-measurement', title: '', description: '' },
    ];
  }

  protected removeFeatureCard(index: number): void {
    this.form.featureCards = this.form.featureCards.filter((_, i) => i !== index);
  }

  protected submit(): void {
    this.saving.set(true);
    this.error.set(null);
    this.success.set(null);

    const payload = this.toProduct(this.form);
    const request$ = this.isNew()
      ? this.adminProducts.create(payload)
      : this.adminProducts.update(payload.id, payload);

    request$.subscribe({
      next: (product) => {
        this.saving.set(false);
        this.success.set('已儲存');
        if (this.isNew()) {
          void this.router.navigate(['/dashboard/products', product.id]);
          this.isNew.set(false);
        }
        this.form = this.fromProduct(product);
      },
      error: (err: { error?: { message?: string } }) => {
        this.saving.set(false);
        this.error.set(err?.error?.message || '儲存失敗');
      },
    });
  }

  private emptyForm(): FormModel {
    return {
      id: '',
      name: '',
      category: '',
      categoryLabel: '',
      modelNumber: '',
      image: '',
      imagesText: '',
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

  private fromProduct(product: Product): FormModel {
    return {
      id: product.id,
      name: product.name,
      category: product.category || '',
      categoryLabel: product.categoryLabel || '',
      modelNumber: product.modelNumber || '',
      image: product.image,
      imagesText: (product.images?.length ? product.images : [product.image]).join('\n'),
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

  private toProduct(form: FormModel): Product {
    const images = form.imagesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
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
      summary: form.summary.trim(),
      description: form.description.trim(),
      licenseNo: form.licenseNo.trim() || undefined,
      hidePrice: form.hidePrice,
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
