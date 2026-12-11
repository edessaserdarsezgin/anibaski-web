// Gizli Portre ürünlerini oluşturur (tek seferlik, tekrar çalıştırılabilir).
//
//   npx tsx --env-file=.env.local scripts/gizli-portre/urunleri_olustur.ts          # deneme: ne oluşacağını yazar
//   npx tsx --env-file=.env.local scripts/gizli-portre/urunleri_olustur.ts --apply  # yazar
//
// Ürünler ve "Gizli Portre" koleksiyonu PASİF oluşur: admin panelinden kontrol edip ikisini de açın.
// Önbellek TTL'i dolunca (birkaç dakika) vitrinde görünür.

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { seedGizliPortre, type SeedRepo } from "./seed";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY yok (--env-file=.env.local)");
const db = createClient(url, key, { auth: { persistSession: false } });
const root = process.cwd();

function must<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
}

const repo: SeedRepo = {
  async findCollectionId(slug) {
    const data = must(await db.from("collections").select("id").eq("slug", slug).maybeSingle(), "koleksiyon okunamadı");
    return (data?.id as string) ?? null;
  },
  async createCollection(row) {
    return (must(await db.from("collections").insert(row).select("id").single(), "koleksiyon oluşturulamadı") as { id: string }).id;
  },
  async productExists(slug) {
    return !!must(await db.from("products").select("id").eq("slug", slug).maybeSingle(), "ürün okunamadı");
  },
  async insertProduct(row) {
    return (must(await db.from("products").insert(row).select("id").single(), `ürün eklenemedi (${row.slug})`) as { id: string }).id;
  },
  async insertVariants(rows) {
    must(await db.from("product_variants").insert(rows), "seçenekler eklenemedi");
  },
  async linkToCollection(collectionId, productId, position) {
    must(
      await db.from("collection_products").insert({ collection_id: collectionId, product_id: productId, position }),
      "koleksiyon bağı eklenemedi",
    );
  },
  async deleteProduct(productId) {
    await db.from("product_variants").delete().eq("productId", productId);
    await db.from("collection_products").delete().eq("product_id", productId);
    must(await db.from("products").delete().eq("id", productId), "yarım ürün silinemedi");
  },
};

/** Admin upload route'uyla aynı hat: EXIF yönü + en uzun kenar 1600 px + WebP q80, bucket "products". */
async function uploadImage(localPath: string): Promise<string> {
  const buf = await sharp(fs.readFileSync(path.join(root, localPath)))
    .rotate()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
  const key = `gizli-portre/${path.basename(localPath, ".jpg").replace("__", "-")}.webp`;
  must(await db.storage.from("products").upload(key, buf, { contentType: "image/webp", upsert: true }), `yüklenemedi (${key})`);
  return db.storage.from("products").getPublicUrl(key).data.publicUrl;
}

async function main() {
  const apply = process.argv.includes("--apply");
  const result = await seedGizliPortre(
    { repo, uploadImage, fileExists: (p) => fs.existsSync(path.join(root, p)) },
    { dryRun: !apply },
  );
  console.log(apply ? "UYGULANDI" : "DENEME (yazmak için --apply)");
  console.log(`Oluşan (${result.created.length}):`, result.created.join(", ") || "—");
  console.log(`Atlanan (${result.skipped.length}):`, result.skipped.join(", ") || "—");
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
