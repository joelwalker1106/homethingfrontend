import { Routes } from '@angular/router';
import { adminGuard } from './guards/admin.guard';
import { AdminBanners } from './pages/admin/banners/admin-banners';
import { AdminBrands } from './pages/admin/brands/admin-brands';
import { AdminCategories } from './pages/admin/categories/admin-categories';
import { AdminDashboard } from './pages/admin/dashboard/admin-dashboard';
import { AdminHomeCategories } from './pages/admin/home-categories/admin-home-categories';
import { AdminMedia } from './pages/admin/media/admin-media';
import { AdminMenus } from './pages/admin/menus/admin-menus';
import { AdminNews } from './pages/admin/news/admin-news';
import { AdminProducts } from './pages/admin/products/admin-products';
import { AdminSettings } from './pages/admin/settings/admin-settings';
import { AdminShell } from './pages/admin/shell/admin-shell';
import { CategoryProducts } from './pages/category-products/category-products';
import { Login } from './pages/login/login';
import { Mainland } from './pages/mainland/mainland';
import { ProductDetail } from './pages/product-detail/product-detail';

export const routes: Routes = [
  { path: '', component: Mainland },
  { path: 'products/:categoryId', component: CategoryProducts },
  { path: 'products/:categoryId/:productId', component: ProductDetail },
  { path: 'login', component: Login },
  {
    path: 'dashboard',
    component: AdminShell,
    canActivate: [adminGuard],
    children: [
      { path: '', component: AdminDashboard },
      { path: 'banners', component: AdminBanners },
      { path: 'home-categories', component: AdminHomeCategories },
      { path: 'news', component: AdminNews },
      { path: 'menus', component: AdminMenus },
      { path: 'media', component: AdminMedia },
      { path: 'settings', component: AdminSettings },
      { path: 'products', component: AdminProducts },
      { path: 'categories', component: AdminCategories },
      { path: 'brands', component: AdminBrands },
      { path: 'products/new', redirectTo: '/dashboard/products' },
      { path: 'products/:productId', redirectTo: '/dashboard/products' },
    ],
  },
  { path: 'admin', redirectTo: 'dashboard', pathMatch: 'prefix' },
];
