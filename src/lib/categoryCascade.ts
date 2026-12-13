import type { SupabaseClient } from "@supabase/supabase-js";

// Kategori aktif/pasif değişiminin ürünlere yansıması.
// Kapatma: kategorideki (ana kategori ya da ek kategori olarak) aktif ürünlerden, HİÇBİR aktif
// kategorisi kalmayanlar pasife alınır ve `deactivated_by_category` ile işaretlenir.
// Açma: yalnız bu kategorinin (ve alt kategorilerinin) işaretlediği ürünler geri açılır.

type ProductRow = { id: string; categoryId: string | null };
type ExtraRow = { productId: string; categoryId: string };

/** Saf karar: tüm kategorileri pasif olan ürünlerin id'leri. */
export function pickProductsToDeactivate(
  products: ProductRow[],
  extras: ExtraRow[],
  inactiveCategoryIds: Set<string>,
): string[] {
  return products
    .filter((p) => {
      const cats = [p.categoryId, ...extras.filter((e) => e.productId === p.id).map((e) => e.categoryId)]
        .filter((c): c is string => !!c);
      return cats.length > 0 && cats.every((c) => inactiveCategoryIds.has(c));
    })
    .map((p) => p.id);
}

/** `categoryIds` (kapatılan kategori + alt kategorileri) pasife alındıktan SONRA çağrılır. */
export async function deactivateOrphanProducts(
  db: SupabaseClient,
  categoryIds: string[],
  markerId: string,
): Promise<number> {
  const [{ data: inactive }, { data: primary }, { data: extraLinks }] = await Promise.all([
    db.from("categories").select("id").eq("is_active", false),
    db.from("products").select("id").eq("isActive", true).in("categoryId", categoryIds),
    db.from("product_categories").select("productId").in("categoryId", categoryIds),
  ]);
  const candidateIds = [...new Set([
    ...(primary ?? []).map((p: { id: string }) => p.id),
    ...(extraLinks ?? []).map((e: { productId: string }) => e.productId),
  ])];
  if (candidateIds.length === 0) return 0;

  const [{ data: products, error: pErr }, { data: extras, error: eErr }] = await Promise.all([
    db.from("products").select('id, "categoryId"').eq("isActive", true).in("id", candidateIds),
    db.from("product_categories").select('"productId", "categoryId"').in("productId", candidateIds),
  ]);
  if (pErr) throw pErr;
  if (eErr) throw eErr;

  const ids = pickProductsToDeactivate(
    (products ?? []) as ProductRow[],
    (extras ?? []) as ExtraRow[],
    new Set((inactive ?? []).map((c: { id: string }) => c.id)),
  );
  if (ids.length === 0) return 0;

  const { error } = await db
    .from("products")
    .update({ isActive: false, deactivated_by_category: markerId })
    .in("id", ids);
  if (error) throw error;
  return ids.length;
}

/** `categoryIds` yeniden açıldıktan sonra: bu kategorilerin kapattığı ürünleri geri açar. */
export async function reactivateMarkedProducts(db: SupabaseClient, categoryIds: string[]): Promise<number> {
  const { data, error } = await db
    .from("products")
    .update({ isActive: true, deactivated_by_category: null })
    .in("deactivated_by_category", categoryIds)
    .select("id");
  if (error) throw error;
  return data?.length ?? 0;
}
