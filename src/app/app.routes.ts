import { Routes } from '@angular/router';
import { adminGuard } from './guards/admin.guard';
import { AdminDashboard } from './pages/admin/dashboard/admin-dashboard';
import { AdminProductForm } from './pages/admin/product-form/admin-product-form';
import { AdminProducts } from './pages/admin/products/admin-products';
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
    path: 'admin',
    component: AdminShell,
    canActivate: [adminGuard],
    children: [
      { path: '', component: AdminDashboard },
      { path: 'products', component: AdminProducts },
      { path: 'products/new', component: AdminProductForm },
      { path: 'products/:productId', component: AdminProductForm },
    ],
  },
];
