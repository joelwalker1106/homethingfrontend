export type ProductTab = 'hot' | 'new' | 'sale';
export type ProductBadge = 'hot' | 'new';

export interface NavLink {
  label: string;
  href: string;
  active?: boolean;
  openInNew?: boolean;
  children?: NavLink[];
}

export type NavMenuLocation = 'header' | 'footer' | 'other';
export type NavLinkType = 'page' | 'category' | 'custom';

export interface NavMenuItem {
  id: string;
  parentId: string | null;
  label: string;
  linkType: NavLinkType;
  linkValue: string;
  icon: string;
  openInNew: boolean;
  enabled: boolean;
  sortOrder: number;
  children?: NavMenuItem[];
}

export interface NavMenu {
  id: string;
  name: string;
  location: NavMenuLocation;
  enabled: boolean;
  sortOrder: number;
  items: NavMenuItem[];
  updatedAt?: string;
}

export interface FeatureItem {
  title: string;
  description: string;
  icon: 'shield' | 'truck' | 'card' | 'headset';
}

export interface CategoryItem {
  id: string;
  name: string;
  image: string;
  hidePrice?: boolean;
  sortOrder?: number;
  parentId?: string | null;
  enabled?: boolean;
  description?: string;
  productCount?: number;
  children?: CategoryItem[];
}

export interface BrandItem {
  id: string;
  name: string;
  nameEn?: string;
  logo: string;
  description?: string;
  sortOrder?: number;
  enabled?: boolean;
  productCount?: number;
}

export interface SpecItem {
  label: string;
  value: string;
}

export interface UsageStep {
  title: string;
  body: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface FeatureCard {
  iconKey: string;
  title: string;
  description: string;
}

export interface Product {
  id: string;
  name: string;
  image: string;
  images?: string[];
  price: number;
  originalPrice?: number;
  rating: number;
  reviewCount: number;
  badge?: ProductBadge;
  tabs: ProductTab[];
  category?: string;
  categoryName?: string;
  categoryLabel?: string;
  modelNumber?: string;
  brand?: string;
  summary?: string;
  description?: string;
  licenseNo?: string;
  hidePrice?: boolean;
  enabled?: boolean;
  sortOrder?: number;
  stockQty?: number | null;
  stockUnlimited?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  inquiryNote?: string;
  introTitle?: string;
  introBody?: string;
  introImage?: string;
  introBullets?: string[];
  usageSteps?: UsageStep[];
  faqs?: FaqItem[];
  featureCards?: FeatureCard[];
  ctaBannerTitle?: string;
  ctaBannerButton?: string;
  highlights?: string[];
  specs?: SpecItem[];
}

export interface PromoBanner {
  id: string;
  eyebrow: string;
  title: string;
  image: string;
  cta: string;
  tone: 'sale' | 'member';
}

export interface HomeBanner {
  id: string;
  title: string;
  subtitle: string;
  buttonText: string;
  buttonLink: string;
  image: string;
  enabled: boolean;
  sortOrder: number;
  updatedAt?: string;
}

export interface HomeCategory {
  id: string;
  name: string;
  image: string;
  link: string;
  enabled: boolean;
  sortOrder: number;
  updatedAt?: string;
}

export interface NewsItem {
  id: string;
  date: string;
  title: string;
  excerpt: string;
  image: string;
}

export type NewsCategory = '衛教知識' | '門市公告' | '選購指南' | '健康生活';

export interface NewsArticle {
  id: string;
  title: string;
  category: NewsCategory;
  image: string;
  content: string;
  excerpt: string;
  publishedAt: string;
  enabled: boolean;
  sortOrder: number;
  updatedAt?: string;
}

export interface FooterColumn {
  title: string;
  links: string[];
}

export interface SiteSocialLink {
  id: string;
  platform: string;
  label: string;
  url: string;
  enabled: boolean;
}

export interface SiteFooterLink {
  id: string;
  label: string;
  url: string;
}

export interface SiteFooterColumn {
  id: string;
  title: string;
  links: SiteFooterLink[];
}

export interface SiteSettings {
  siteName: string;
  siteSubtitle: string;
  siteDescription: string;
  logoLight: string;
  logoDark: string;
  favicon: string;
  primaryColor: string;
  secondaryColor: string;
  online: boolean;
  defaultLanguage: string;
  timezone: string;
  contactPhone: string;
  contactEmail: string;
  contactAddress: string;
  businessHours: string;
  lineId: string;
  socialLinks: SiteSocialLink[];
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  footerCopyright: string;
  footerColumns: SiteFooterColumn[];
  googleAnalyticsId: string;
  maintenanceMessage: string;
  updatedAt?: string;
}
