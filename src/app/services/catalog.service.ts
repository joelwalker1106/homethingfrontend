import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, of } from 'rxjs';
import { NEWS, PROMOS } from '../pages/mainland/data';
import { NAV_LINKS } from '../components/menu/nav-links';
import {
  BrandItem,
  CategoryItem,
  HomeBanner,
  HomeCategory,
  NavLink,
  NavMenu,
  NavMenuItem,
  NewsArticle,
  NewsItem,
  Product,
  PromoBanner,
} from '../pages/mainland/models';

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);

  getCategories() {
    return this.http
      .get<CategoryItem[]>('/api/categories')
      .pipe(catchError(() => of([] as CategoryItem[])));
  }

  getCategoriesManage() {
    return this.http
      .get<CategoryItem[]>('/api/categories/manage', { params: { tree: '0' } })
      .pipe(catchError(() => of([] as CategoryItem[])));
  }

  getBrands() {
    return this.http
      .get<BrandItem[]>('/api/brands')
      .pipe(catchError(() => of([] as BrandItem[])));
  }

  getBrandsManage() {
    return this.http
      .get<BrandItem[]>('/api/brands/manage')
      .pipe(catchError(() => of([] as BrandItem[])));
  }

  getCategory(id: string) {
    return this.http
      .get<CategoryItem | null>(`/api/categories/${id}`)
      .pipe(catchError(() => of(null)));
  }

  getProducts() {
    return this.http.get<Product[]>('/api/products').pipe(catchError(() => of([] as Product[])));
  }

  getProductsByCategory(categoryId: string) {
    return this.http
      .get<Product[]>('/api/products', { params: { category: categoryId } })
      .pipe(catchError(() => of([] as Product[])));
  }

  getProduct(id: string) {
    return this.http
      .get<Product | null>(`/api/products/${id}`)
      .pipe(catchError(() => of(null)));
  }

  getPromos() {
    return this.http.get<PromoBanner[]>('/api/promos').pipe(catchError(() => of(PROMOS)));
  }

  getHomeBanners() {
    return this.http
      .get<HomeBanner[]>('/api/banners')
      .pipe(catchError(() => of([] as HomeBanner[])));
  }

  getHomeCategories() {
    return this.http
      .get<HomeCategory[]>('/api/home-categories')
      .pipe(catchError(() => of([] as HomeCategory[])));
  }

  getNews() {
    return this.http.get<NewsArticle[]>('/api/news').pipe(
      map((articles) =>
        articles.map(
          (article): NewsItem => ({
            id: article.id,
            date: article.publishedAt.replace(/\//g, '.').slice(0, 10),
            title: article.title,
            excerpt: article.excerpt || article.title,
            image: article.image,
          }),
        ),
      ),
      catchError(() => of(NEWS)),
    );
  }

  getHeaderNavLinks() {
    return this.http.get<NavMenu[]>('/api/menus', { params: { location: 'header' } }).pipe(
      map((menus) => {
        const menu = menus.find((item) => item.enabled) || menus[0];
        if (!menu?.items?.length) {
          return NAV_LINKS;
        }
        return this.mapMenuItemsToLinks(menu.items);
      }),
      catchError(() => of(NAV_LINKS)),
    );
  }

  private mapMenuItemsToLinks(items: NavMenuItem[]): NavLink[] {
    return items
      .filter((item) => item.enabled)
      .map((item) => ({
        label: item.label,
        href: this.hrefOf(item),
        openInNew: item.openInNew,
        children: item.children?.length
          ? this.mapMenuItemsToLinks(item.children)
          : undefined,
      }));
  }

  private hrefOf(item: NavMenuItem): string {
    if (item.linkType === 'category') {
      return `/products/${item.linkValue}`;
    }
    return item.linkValue || '#';
  }
}
