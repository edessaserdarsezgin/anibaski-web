import { activeDiscountPercent } from "@/lib/pricing";

// Admin ürün listesi: arama + filtre + sıralama (saf; sayfa veriyi çekip buraya verir).

export type AdminProductRow = {
  id: string;
  name: string;
  slug: string;
  basePrice: number;
  isActive: boolean | null;
  createdAt: string;
  categoryId: string | null;
  discount_percent: number | null;
  discount_starts_at: string | null;
  discount_ends_at: string | null;
  is_featured: boolean | null;
  requiresPhotoUpload: boolean | null;
  cod_allowed: boolean | null;
  metaDescription: string | null;
  deactivated_by_category: string | null;
  orderCount: number;
  categoryIds: string[]; // ana + ek kategoriler
  collectionIds: string[];
};

export const FEATURE_FILTERS = {
  indirimli: "İndirimli",
  one: "Öne çıkan",
  foto: "Fotoğraf yüklemeli",
  kapida_yok: "Kapıda ödeme kapalı",
  seo: "SEO açıklaması eksik",
} as const;
export type FeatureKey = keyof typeof FEATURE_FILTERS;

export const SORT_OPTIONS = {
  yeni: "En yeni",
  eski: "En eski",
  ad: "Ada göre (A-Z)",
  fiyat_artan: "Fiyat (artan)",
  fiyat_azalan: "Fiyat (azalan)",
  cok_satan: "En çok satan",
} as const;
export type SortKey = keyof typeof SORT_OPTIONS;

export type AdminProductQuery = {
  q?: string;
  /** Seçilen kategori ve alt kategorilerinin id'leri (boş = filtre yok). */
  categoryIds?: string[];
  status?: "aktif" | "pasif" | "kategori";
  collectionId?: string;
  features?: FeatureKey[];
  sort?: SortKey;
};

/** Türkçe karakter ve büyük/küçük harf duyarsız karşılaştırma için sadeleştirir. */
export function foldTr(s: string): string {
  return s
    .toLocaleLowerCase("tr")
    .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i")
    .replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u")
    .replace(/â/g, "a").replace(/î/g, "i").replace(/û/g, "u");
}

function hasFeature(p: AdminProductRow, f: FeatureKey, now: Date): boolean {
  switch (f) {
    case "indirimli": return activeDiscountPercent(p, now) > 0;
    case "one": return !!p.is_featured;
    case "foto": return !!p.requiresPhotoUpload;
    case "kapida_yok": return p.cod_allowed === false;
    case "seo": return !p.metaDescription?.trim();
  }
}

export function filterAndSortProducts(
  rows: AdminProductRow[],
  query: AdminProductQuery,
  now: Date = new Date(),
): AdminProductRow[] {
  const needle = query.q?.trim() ? foldTr(query.q.trim()) : "";
  const cats = query.categoryIds?.length ? new Set(query.categoryIds) : null;

  const out = rows.filter((p) => {
    if (needle && !foldTr(`${p.name} ${p.slug}`).includes(needle)) return false;
    if (cats && !p.categoryIds.some((c) => cats.has(c))) return false;
    if (query.status === "aktif" && p.isActive === false) return false;
    if (query.status === "pasif" && p.isActive !== false) return false;
    if (query.status === "kategori" && !p.deactivated_by_category) return false;
    if (query.collectionId && !p.collectionIds.includes(query.collectionId)) return false;
    if (query.features?.some((f) => !hasFeature(p, f, now))) return false;
    return true;
  });

  const byNew = (a: AdminProductRow, b: AdminProductRow) => b.createdAt.localeCompare(a.createdAt);
  const cmp: Record<SortKey, (a: AdminProductRow, b: AdminProductRow) => number> = {
    yeni: byNew,
    eski: (a, b) => a.createdAt.localeCompare(b.createdAt),
    ad: (a, b) => a.name.localeCompare(b.name, "tr"),
    fiyat_artan: (a, b) => a.basePrice - b.basePrice || byNew(a, b),
    fiyat_azalan: (a, b) => b.basePrice - a.basePrice || byNew(a, b),
    cok_satan: (a, b) => b.orderCount - a.orderCount || byNew(a, b),
  };
  return out.sort(cmp[query.sort ?? "yeni"] ?? byNew);
}
