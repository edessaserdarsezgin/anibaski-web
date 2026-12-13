import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/server";
import ToggleActiveButton from "./ToggleActiveButton";
import DuplicateButton from "./DuplicateButton";
import ProductFilters from "./ProductFilters";
import {
  filterAndSortProducts, FEATURE_FILTERS, SORT_OPTIONS,
  type AdminProductRow, type AdminProductQuery, type FeatureKey, type SortKey,
} from "@/lib/adminProductFilter";

export const metadata = { title: "Ürünler | Admin" };

type Props = {
  searchParams: Promise<{ q?: string; kat?: string; durum?: string; kol?: string; ozellik?: string; sirala?: string }>;
};

type Cat = { id: string; name: string; parentId: string | null };

export default async function AdminUrunlerPage({ searchParams }: Props) {
  const sp = await searchParams;
  const supabase = createAdminClient();
  const [{ data: rawProducts }, { data: counts }, { data: extraCats }, { data: colLinks }, { data: cats }, { data: cols }] = await Promise.all([
    supabase
      .from("products")
      .select('id, name, slug, basePrice, isActive, createdAt, categoryId, discount_percent, discount_starts_at, discount_ends_at, is_featured, requiresPhotoUpload, cod_allowed, metaDescription, deactivated_by_category, category:categories!products_categoryId_fkey(name)'),
    supabase.from("products_with_order_count").select('id, "orderCount"'),
    supabase.from("product_categories").select('"productId", "categoryId"'),
    supabase.from("collection_products").select("collection_id, product_id"),
    supabase.from("categories").select('id, name, "parentId"').order("sort_order").order("name"),
    supabase.from("collections").select("id, name").order("sort_order").order("name"),
  ]);

  const orderCount = new Map((counts ?? []).map((c) => [c.id as string, Number(c.orderCount) || 0]));
  const rows: (AdminProductRow & { categoryName: string | null })[] = (rawProducts ?? []).map((p) => ({
    ...(p as unknown as AdminProductRow),
    basePrice: Number(p.basePrice),
    orderCount: orderCount.get(p.id) ?? 0,
    categoryIds: [p.categoryId, ...(extraCats ?? []).filter((e) => e.productId === p.id).map((e) => e.categoryId)].filter(Boolean) as string[],
    collectionIds: (colLinks ?? []).filter((l) => l.product_id === p.id).map((l) => l.collection_id as string),
    categoryName: (p.category as unknown as { name: string } | null)?.name ?? null,
  }));

  // Kategori seçeneği: üst kategori + altında girintili alt kategorileri; seçilen üst kategori altlarını da kapsar.
  const allCats = (cats ?? []) as Cat[];
  const categoryOptions = allCats.filter((c) => !c.parentId).flatMap((parent) => [
    { value: parent.id, label: parent.name },
    ...allCats.filter((c) => c.parentId === parent.id).map((c) => ({ value: c.id, label: `— ${c.name}` })),
  ]);
  const features = (sp.ozellik ?? "").split(",").filter((f): f is FeatureKey => f in FEATURE_FILTERS);
  const query: AdminProductQuery = {
    q: sp.q,
    categoryIds: sp.kat ? [sp.kat, ...allCats.filter((c) => c.parentId === sp.kat).map((c) => c.id)] : undefined,
    status: sp.durum === "aktif" || sp.durum === "pasif" || sp.durum === "kategori" ? sp.durum : undefined,
    collectionId: sp.kol || undefined,
    features,
    sort: sp.sirala && sp.sirala in SORT_OPTIONS ? (sp.sirala as SortKey) : "yeni",
  };
  const products = filterAndSortProducts(rows, query) as typeof rows;

  const emptyText = rows.length ? "Bu filtrelere uyan ürün yok." : "Henüz ürün yok.";

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h1 className="font-serif text-3xl text-text">Ürünler</h1>
        <Link href="/admin/urunler/yeni" className="px-5 py-2.5 bg-primary hover:bg-primary-hover text-white text-sm font-semibold rounded-full transition-colors">
          + Yeni Ürün
        </Link>
      </div>

      <ProductFilters
        categories={categoryOptions}
        collections={(cols ?? []).map((c) => ({ value: c.id as string, label: c.name as string }))}
        shown={products.length}
        total={rows.length}
      />

      {/* Mobil kart düzeni */}
      <div className="md:hidden flex flex-col gap-3">
        {!products?.length ? (
          <p className="text-sm text-text-light bg-white rounded-2xl border border-border p-6">{emptyText}</p>
        ) : products.map((product) => {
          const cat = product.categoryName;
          return (
            <div key={product.id} className={`bg-white rounded-2xl border border-border p-4 flex flex-col gap-3 ${product.isActive === false ? "opacity-50" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-text">{product.name}</p>
                  <p className="text-xs text-text-light font-mono truncate">{product.slug}</p>
                </div>
                <p className="font-semibold text-primary whitespace-nowrap">{Number(product.basePrice).toLocaleString("tr-TR")} ₺</p>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-2">
                <span className="text-xs text-text-light">{cat}</span>
                <div className="flex items-center gap-3">
                  <ToggleActiveButton id={product.id} isActive={product.isActive ?? true} />
                  <Link href={`/admin/urunler/${product.id}/duzenle`} className="text-xs text-primary font-semibold">Düzenle</Link>
                  <DuplicateButton id={product.id} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Masaüstü tablo */}
      <div className="hidden md:block bg-white rounded-2xl border border-border overflow-hidden">
        {!products?.length ? (
          <p className="text-sm text-text-light p-6">{emptyText}</p>
        ) : (
          <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-bg">
              <tr className="text-text-light">
                <th className="text-left px-6 py-3 font-semibold">Ürün</th>
                <th className="text-left px-4 py-3 font-semibold">Kategori</th>
                <th className="text-right px-4 py-3 font-semibold">Fiyat</th>
                <th className="text-center px-4 py-3 font-semibold">Durum</th>
                <th className="px-6 py-3" />
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id} className={`border-b border-border last:border-0 hover:bg-bg transition-colors ${product.isActive === false ? "opacity-50" : ""}`}>
                  <td className="px-6 py-4">
                    <p className="font-semibold text-text">{product.name}</p>
                    <p className="text-xs text-text-light mt-0.5">{product.slug}</p>
                  </td>
                  <td className="px-4 py-4 text-text-light">{product.categoryName}</td>
                  <td className="px-4 py-4 text-right font-semibold text-primary">
                    {Number(product.basePrice).toLocaleString("tr-TR")} ₺
                  </td>
                  <td className="px-4 py-4 text-center">
                    <ToggleActiveButton id={product.id} isActive={product.isActive ?? true} />
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <Link href={`/admin/urunler/${product.id}/duzenle`} className="text-xs text-primary hover:underline font-semibold">
                        Düzenle
                      </Link>
                      <DuplicateButton id={product.id} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </div>
    </div>
  );
}
