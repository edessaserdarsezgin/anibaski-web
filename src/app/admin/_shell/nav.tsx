// Admin menüsü — tek kaynak: kenar menü + hızlı arama (Ctrl+K) aynı listeyi kullanır.
import type { ReactNode } from "react";

export type BadgeKey = "orders" | "questions";
export type NavItem = { href: string; label: string; icon: ReactNode; badge?: BadgeKey; keywords?: string };
export type NavGroup = { label: string | null; items: NavItem[] };

// 24px ızgarada çizgi ikonlar (stroke = currentColor)
const I = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
    {children}
  </svg>
);

const icons = {
  overview: <I><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></I>,
  orders: <I><path d="M21 8 12 3 3 8v8l9 5 9-5Z" /><path d="m3 8 9 5 9-5M12 13v8" /></I>,
  users: <I><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.8c1.6.8 2.6 2.6 3 5.2" /></I>,
  products: <I><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></I>,
  categories: <I><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" /></I>,
  collections: <I><rect x="7" y="3" width="14" height="14" rx="2" /><path d="M17 21H5a2 2 0 0 1-2-2V7" /></I>,
  tags: <I><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9Z" /><circle cx="7.5" cy="7.5" r="1.2" /></I>,
  reviews: <I><path d="m12 3 2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.8Z" /></I>,
  questions: <I><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" /><path d="M9.8 9.5a2.3 2.3 0 0 1 4.4.8c0 1.6-2.2 2-2.2 3.2M12 16h.01" /></I>,
  discount: <I><path d="M19 5 5 19" /><circle cx="7" cy="7" r="2.5" /><circle cx="17" cy="17" r="2.5" /></I>,
  banner: <I><path d="M3 10v4a1 1 0 0 0 1 1h2l5 4V5L6 9H4a1 1 0 0 0-1 1Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></I>,
  campaigns: <I><rect x="3" y="8" width="18" height="13" rx="1.5" /><path d="M12 8v13M3 12h18M12 8S10.5 3 7.5 3.5C5 4 6 8 12 8ZM12 8s1.5-5 4.5-4.5C19 4 18 8 12 8Z" /></I>,
  seo: <I><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></I>,
  stats: <I><path d="M3 3v18h18" /><path d="M7 15l4-4 3 3 6-6" /></I>,
  reports: <I><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" /><path d="M14 3v6h6M8 13h8M8 17h5" /></I>,
  shipping: <I><path d="M2 6h11v10H2zM13 10h4l3 3v3h-7" /><circle cx="6" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></I>,
  company: <I><path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4" /></I>,
  notifications: <I><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></I>,
  tax: <I><path d="M7 3h10a2 2 0 0 1 2 2v16l-3-2-2 2-2-2-2 2-2-2-3 2V5a2 2 0 0 1 2-2Z" /><path d="m9 13 6-6" /><circle cx="9.5" cy="7.5" r="1" /><circle cx="14.5" cy="12.5" r="1" /></I>,
  payment: <I><rect x="2.5" y="5" width="19" height="14" rx="2" /><path d="M2.5 10h19M6.5 15h4" /></I>,
  sheet: <I><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M3 15h18M9 3v18" /></I>,
  documents: <I><path d="M6 9V3h12v6M6 17H4a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2" /><path d="M6 14h12v7H6z" /></I>,
  aiCredit: <I><circle cx="12" cy="12" r="9" /><path d="M12 7v10M9.5 9.5h3.75a1.75 1.75 0 0 1 0 3.5h-2.5a1.75 1.75 0 0 0 0 3.5H14.5" /></I>,
  aiTools: <I><path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9Z" /><path d="M19 16v4M17 18h4" /></I>,
};

export const NAV_GROUPS: NavGroup[] = [
  { label: null, items: [
    { href: "/admin", label: "Genel Bakış", icon: icons.overview, keywords: "ana sayfa dashboard" },
  ] },
  { label: "Satış", items: [
    { href: "/admin/siparisler", label: "Siparişler", icon: icons.orders, badge: "orders", keywords: "sipariş makbuz kargo" },
    { href: "/admin/uyeler", label: "Üyeler", icon: icons.users, keywords: "müşteri kullanıcı" },
  ] },
  { label: "Katalog", items: [
    { href: "/admin/urunler", label: "Ürünler", icon: icons.products, keywords: "ürün fiyat" },
    { href: "/admin/kategoriler", label: "Kategoriler", icon: icons.categories },
    { href: "/admin/koleksiyonlar", label: "Koleksiyonlar", icon: icons.collections },
    { href: "/admin/etiketler", label: "Etiketler", icon: icons.tags },
  ] },
  { label: "Müşteri", items: [
    { href: "/admin/soru-cevap", label: "Soru & Cevap", icon: icons.questions, badge: "questions", keywords: "soru cevap" },
    { href: "/admin/yorumlar", label: "Yorumlar", icon: icons.reviews, keywords: "değerlendirme puan" },
  ] },
  { label: "Pazarlama", items: [
    { href: "/admin/indirim", label: "İndirim", icon: icons.discount, keywords: "kupon promosyon" },
    { href: "/admin/kampanyalar", label: "Kampanyalar", icon: icons.campaigns },
    { href: "/admin/banner", label: "Duyuru Bandı", icon: icons.banner, keywords: "banner" },
    { href: "/admin/seo", label: "SEO", icon: icons.seo, keywords: "google arama" },
  ] },
  { label: "Raporlar", items: [
    { href: "/admin/istatistik", label: "İstatistik", icon: icons.stats },
    { href: "/admin/raporlar", label: "Raporlar", icon: icons.reports, keywords: "satış rapor" },
  ] },
  { label: "Ayarlar", items: [
    { href: "/admin/kargo-ayarlari", label: "Kargo", icon: icons.shipping, keywords: "kargo ücret eşik" },
    { href: "/admin/odeme", label: "Ödeme", icon: icons.payment, keywords: "paytr komisyon kapıda tahsilat net kargo maliyet desi tarife" },
    { href: "/admin/excel-sablonlari", label: "Excel Şablonları", icon: icons.sheet, keywords: "fatura entegratör navlungo kargo excel toplu yükleme şablon" },
    { href: "/admin/kdv", label: "KDV", icon: icons.tax, keywords: "vergi fatura oran" },
    { href: "/admin/firma-bilgileri", label: "Firma Bilgileri", icon: icons.company },
    { href: "/admin/bildirimler", label: "Bildirimler", icon: icons.notifications, keywords: "e-posta whatsapp mail bildirim" },
    { href: "/admin/belgeler", label: "Belge Ayarları", icon: icons.documents, keywords: "makbuz yazdır" },
    { href: "/admin/ai-kredi", label: "AI Kredi", icon: icons.aiCredit, keywords: "kredi stüdyo" },
    { href: "/admin/ai-araclar", label: "AI Araçlar", icon: icons.aiTools, keywords: "stüdyo yapay zeka" },
  ] },
];

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export function isActive(href: string, pathname: string) {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(href + "/");
}
