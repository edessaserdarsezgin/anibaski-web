import Link from "next/link";
import Image from "next/image";
import { PageHeader, TablePanel, Th, EmptyState, money } from "../_shell/ui";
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
      .select('id, name, slug, images, basePrice, isActive, createdAt, categoryId, discount_percent, discount_starts_at, discount_ends_at, is_featured, requiresPhotoUpload, cod_allowed, metaDescription, deactivated_by_category, category:categories!products_categoryId_fkey(name)'),
    supabase.from("products_with_order_count").select('id, "orderCount"'),
    supabase.from("product_categories").select('"productId", "categoryId"'),
    supabase.from("collection_products").select("collection_id, product_id"),
    supabase.from("categories").select('id, name, "parentId"').order("sort_order").order("name"),
    supabase.from("collections").select("id, name").order("sort_order").order("name"),
  ]);

  const orderCount = new Map((counts ?? []).map((c) => [c.id as string, Number(c.orderCount) || 0]));
  const rows: (AdminProductRow & { categoryName: string | null; image: string | null })[] = (rawProducts ?? []).map((p) => ({
    ...(p as unknown as AdminProductRow),
    basePrice: Number(p.basePrice),
    orderCount: orderCount.get(p.id) ?? 0,
    categoryIds: [p.categoryId, ...(extraCats ?? []).filter((e) => e.productId === p.id).map((e) => e.categoryId)].filter(Boolean) as string[],
    collectionIds: (colLinks ?? []).filter((l) => l.product_id === p.id).map((l) => l.collection_id as string),
    categoryName: (p.category as unknown as { name: string } | null)?.name ?? null,
    image: (p.images as string[] | null)?.[0] ?? null,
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
      <PageHeader
        title="Ürünler"
        action={
          <Link href="/admin/urunler/yeni" className="px-5 py-2.5 bg-primary hover:bg-primary-hover text-white text-sm font-semibold rounded-full transition-colors">
            Yeni ürün ekle
          </Link>
        }
      />

      <ProductFilters
        categories={categoryOptions}
        collections={(cols ?? []).map((c) => ({ value: c.id as string, label: c.name as string }))}
        shown={products.length}
        total={rows.length}
      />

      {/* Mobil kart düzeni */}
      <div className="md:hidden flex flex-col gap-3">
        {!products.length ? <EmptyState card>{emptyText}</EmptyState> : products.map((product) => (
          <div key={product.id} className="bg-white rounded-2xl border border-border p-4 flex flex-col gap-3">
            <div className={`flex items-start gap-3 ${product.isActive === false ? "opacity-60" : ""}`}>
              <Thumb src={product.image} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-text">{product.name}</p>
                <p className="text-xs text-text-light">{product.categoryName ?? "Kategorisiz"}</p>
              </div>
              <p className="font-semibold text-primary whitespace-nowrap">{money(product.basePrice)}</p>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-2">
              <ToggleActiveButton id={product.id} isActive={product.isActive ?? true} />
              <div className="flex items-center gap-4">
                <DuplicateButton id={product.id} />
                <Link href={`/admin/urunler/${product.id}/duzenle`} className="text-sm text-primary font-semibold py-1">Düzenle</Link>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Masaüstü tablo */}
      <TablePanel empty={products.length ? undefined : <EmptyState>{emptyText}</EmptyState>}>
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-bg">
            <tr className="text-text-light">
              <Th>Ürün</Th>
              <Th>Kategori</Th>
              <Th align="right">Fiyat</Th>
              <Th align="center">Durum</Th>
              <Th><span className="sr-only">İşlemler</span></Th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => {
              const dim = product.isActive === false ? "opacity-60" : "";
              return (
                <tr key={product.id} className="border-b border-border last:border-0 hover:bg-bg transition-colors">
                  <td className={`pl-6 pr-4 py-3 ${dim}`}>
                    <div className="flex items-center gap-3">
                      <Thumb src={product.image} />
                      <div className="min-w-0">
                        <Link href={`/admin/urunler/${product.id}/duzenle`} className="font-semibold text-text hover:text-primary">{product.name}</Link>
                        <p className="text-xs text-text-light mt-0.5">{product.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className={`px-4 py-3 text-text-light ${dim}`}>{product.categoryName ?? "Kategorisiz"}</td>
                  <td className={`px-4 py-3 text-right font-semibold text-primary tabular-nums ${dim}`}>{money(product.basePrice)}</td>
                  <td className="px-4 py-3 text-center">
                    <ToggleActiveButton id={product.id} isActive={product.isActive ?? true} />
                  </td>
                  <td className="pl-4 pr-6 py-3">
                    <div className="flex items-center justify-end gap-4">
                      <DuplicateButton id={product.id} />
                      <Link href={`/admin/urunler/${product.id}/duzenle`} className="text-xs text-primary hover:underline font-semibold">Düzenle</Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TablePanel>
    </div>
  );
}

function Thumb({ src }: { src: string | null }) {
  return (
    <div className="relative size-12 shrink-0 overflow-hidden rounded-lg border border-border bg-bg">
      {src
        ? <Image src={src} alt="" fill sizes="48px" className="object-cover" />
        : <span className="absolute inset-0 grid place-items-center text-xs leading-tight text-center text-text-light">Görsel yok</span>}
    </div>
  );
}
