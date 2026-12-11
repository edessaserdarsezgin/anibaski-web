// scripts/gizli-portre/seed.ts — Gizli Portre ürünlerini oluşturan çekirdek. Bağımlılıklar
// enjekte edilir (testte sahte depo). Gerçek bağlantı: urunleri_olustur.ts.
//
// Güvenlik: önce TÜM görsellerin varlığı denetlenir; eksik varsa hiçbir şey yazılmaz.
// İdempotent: slug'ı zaten olan ürün atlanır (koleksiyon da yeniden oluşturulmaz). Ürün eklendikten
// sonraki adım başarısız olursa ürün silinir — yoksa tekrar çalıştırma onu "var" sayıp seçeneksiz bırakırdı.
// Koleksiyon PASİF oluşur: ürünler açılırken admin'den o da açılır (yoksa boş koleksiyon sitede görünürdü).

import {
  GIZLI_PORTRE_STYLES,
  GIZLI_PORTRE_COLLECTION_SLUG,
  buildGizliPortreProduct,
} from "../../src/lib/gizliPortre";

export type SeedRepo = {
  findCollectionId(slug: string): Promise<string | null>;
  createCollection(row: Record<string, unknown>): Promise<string>;
  productExists(slug: string): Promise<boolean>;
  insertProduct(row: Record<string, unknown>): Promise<string>;
  insertVariants(rows: Record<string, unknown>[]): Promise<void>;
  linkToCollection(collectionId: string, productId: string, position: number): Promise<void>;
  /** Ara adım başarısız olursa yarım kalan ürünü geri almak için (seçenekler/bağlar FK ile ya da hiç oluşmadı). */
  deleteProduct(productId: string): Promise<void>;
};

export type SeedDeps = {
  repo: SeedRepo;
  uploadImage(localPath: string): Promise<string>;
  fileExists(path: string): boolean;
};

export const KATALOG_DIR = "public/gizli-portre/katalog";
const imagePaths = (slug: string) => [`${KATALOG_DIR}/${slug}__normal.jpg`, `${KATALOG_DIR}/${slug}__foto.jpg`];

export async function seedGizliPortre(
  deps: SeedDeps,
  opts: { dryRun: boolean },
): Promise<{ created: string[]; skipped: string[] }> {
  const missing = GIZLI_PORTRE_STYLES.flatMap((s) => imagePaths(s.slug).filter((p) => !deps.fileExists(p)));
  if (missing.length) throw new Error(`Görsel eksik, hiçbir şey yazılmadı: ${missing.join(", ")}`);

  const created: string[] = [];
  const skipped: string[] = [];

  let collectionId = await deps.repo.findCollectionId(GIZLI_PORTRE_COLLECTION_SLUG);
  if (!collectionId && !opts.dryRun) {
    collectionId = await deps.repo.createCollection({
      name: "Gizli Portre",
      slug: GIZLI_PORTRE_COLLECTION_SLUG,
      description: "Fotoğrafınızdaki yüzün çiçek tablosuna gizlendiği kişiye özel kanvas tablolar.",
      is_active: false,
      show_on_home: false,
    });
  }

  for (const [position, style] of GIZLI_PORTRE_STYLES.entries()) {
    const { product, variants } = buildGizliPortreProduct(style);
    if (await deps.repo.productExists(product.slug)) {
      skipped.push(product.name);
      continue;
    }
    created.push(product.name);
    if (opts.dryRun) continue;

    const images = [];
    for (const p of imagePaths(style.slug)) images.push(await deps.uploadImage(p));
    const productId = await deps.repo.insertProduct({ ...product, images });
    try {
      await deps.repo.insertVariants(variants.map((v) => ({ ...v, productId })));
      await deps.repo.linkToCollection(collectionId as string, productId, position);
    } catch (e) {
      await deps.repo.deleteProduct(productId);
      throw e;
    }
  }

  return { created, skipped };
}
