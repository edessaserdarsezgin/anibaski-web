import { createAdminClient } from "@/lib/supabase/server";

// Pasif ürün/kategori/koleksiyon adresine gelenleri 404 yerine en yakın AKTİF sayfaya gönderir:
// ürün → kategorisi → üst kategorisi → /urunler; kategori → üst kategorisi → /urunler;
// koleksiyon → /koleksiyonlar.
// Kayıt hiç yoksa null döner (çağıran 404 verir). Yönlendirme geçicidir (307):
// kayıt yeniden açılınca adres eskisi gibi çalışır.

const FALLBACK = "/urunler";

type Cat = { slug: string; is_active: boolean; parentId: string | null };

async function nearestActiveCategory(db: ReturnType<typeof createAdminClient>, categoryId: string | null): Promise<string> {
  // En fazla iki seviye (kategori → üst kategori); döngüye karşı sınırlı.
  for (let i = 0, id = categoryId; id && i < 3; i++) {
    const { data } = await db.from("categories").select('slug, is_active, "parentId"').eq("id", id).maybeSingle();
    const cat = data as Cat | null;
    if (!cat) break;
    if (cat.is_active) return `/kategoriler/${cat.slug}`;
    id = cat.parentId;
  }
  return FALLBACK;
}

export async function inactiveProductRedirect(slug: string): Promise<string | null> {
  const db = createAdminClient();
  const { data } = await db.from("products").select('"categoryId", "isActive"').eq("slug", slug).maybeSingle();
  if (!data || data.isActive) return null;
  return nearestActiveCategory(db, data.categoryId as string | null);
}

export async function inactiveCategoryRedirect(slug: string): Promise<string | null> {
  const db = createAdminClient();
  const { data } = await db.from("categories").select('is_active, "parentId"').eq("slug", slug).maybeSingle();
  if (!data || data.is_active) return null;
  return nearestActiveCategory(db, data.parentId as string | null);
}

// Pasif koleksiyon → koleksiyonlar dizini (koleksiyonların üst seviyesi yok).
export async function inactiveCollectionRedirect(slug: string): Promise<string | null> {
  const db = createAdminClient();
  const { data } = await db.from("collections").select("is_active").eq("slug", slug).maybeSingle();
  if (!data || data.is_active) return null;
  return "/koleksiyonlar";
}
