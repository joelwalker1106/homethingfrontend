import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../../../services/catalog.service';

type RecentItem = {
  type: 'banner' | 'product' | 'news';
  typeLabel: string;
  content: string;
  updatedAt: string;
  link: string;
};

@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink],
  templateUrl: './admin-dashboard.html',
  styleUrl: './admin-dashboard.scss',
})
export class AdminDashboard implements OnInit {
  private readonly catalog = inject(CatalogService);

  protected readonly productCount = signal(0);
  protected readonly categoryCount = signal(0);
  protected readonly newsCount = signal(0);
  protected readonly greeting = this.buildGreeting();

  protected readonly stats = [
    { key: 'products', label: '商品總數', icon: 'box' },
    { key: 'banners', label: '首頁 Banner', icon: 'image', value: 3 },
    { key: 'categories', label: '熱門分類', icon: 'grid' },
    { key: 'news', label: '最新消息', icon: 'doc', value: 4 },
  ] as const;

  protected readonly categoryThumbs = [
    { label: '行動輔具', image: '/images/product-wheelchair.png' },
    { label: '居家照護', image: '/images/product-carebed.png' },
    { label: '健康監測', image: '/images/product-bp-basic.png' },
    { label: '呼吸治療', image: '/images/product-oxygen.jpg' },
  ];

  protected readonly recentItems: RecentItem[] = [
    {
      type: 'banner',
      typeLabel: 'Banner',
      content: '更新首頁 Banner：為家人的健康，找到合適的照護用品',
      updatedAt: '2026/11/10 10:24',
      link: '/dashboard/banners',
    },
    {
      type: 'product',
      typeLabel: '商品',
      content: '新增商品：BP BASIC 上臂式電子血壓計',
      updatedAt: '2026/11/09 16:38',
      link: '/dashboard/products',
    },
    {
      type: 'news',
      typeLabel: '最新消息',
      content: '發佈文章：居家健康照護小知識',
      updatedAt: '2026/11/09 14:20',
      link: '/dashboard/news',
    },
  ];

  ngOnInit(): void {
    this.catalog.getProducts().subscribe((products) => this.productCount.set(products.length));
    this.catalog
      .getHomeCategories()
      .subscribe((categories) => this.categoryCount.set(categories.length));
    this.catalog.getNews().subscribe((items) => this.newsCount.set(items.length));
  }

  protected statValue(key: string): number {
    if (key === 'products') {
      return this.productCount();
    }
    if (key === 'categories') {
      return this.categoryCount() || 6;
    }
    if (key === 'banners') {
      return 3;
    }
    return this.newsCount() || 4;
  }

  private buildGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) {
      return '早安，管理員';
    }
    if (hour < 18) {
      return '午安，管理員';
    }
    return '晚安，管理員';
  }
}
