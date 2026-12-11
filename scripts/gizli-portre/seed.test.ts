import { describe, it, expect, vi } from "vitest";
import { seedGizliPortre, type SeedRepo } from "./seed";

/** Bellek içi sahte depo: eklenenleri kaydeder, slug'ları hatırlar. */
function fakeRepo() {
  const products = new Map<string, Record<string, unknown>>();
  const variants: Record<string, unknown>[] = [];
  const links: { collectionId: string; productId: string; position: number }[] = [];
  let collection: string | null = null;
  const repo: SeedRepo = {
    findCollectionId: vi.fn(async () => collection),
    createCollection: vi.fn(async () => (collection = "col-1")),
    productExists: vi.fn(async (slug: string) => products.has(slug)),
    insertProduct: vi.fn(async (row) => { products.set(row.slug as string, row); return `p-${row.slug}`; }),
    insertVariants: vi.fn(async (rows) => { variants.push(...rows); }),
    linkToCollection: vi.fn(async (collectionId, productId, position) => { links.push({ collectionId, productId, position }); }),
    deleteProduct: vi.fn(async (id: string) => { products.delete(id.replace(/^p-/, "")); }),
  };
  return { repo, products, variants, links };
}

const deps = (repo: SeedRepo, missing: string[] = []) => ({
  repo,
  uploadImage: vi.fn(async (p: string) => `https://cdn/${p.split("/").pop()}`),
  fileExists: (p: string) => !missing.some((m) => p.endsWith(m)),
});

describe("seedGizliPortre", () => {
  it("boş veritabanında 18 ürün, 54 seçenek, 18 koleksiyon bağı, 36 görsel", async () => {
    const f = fakeRepo();
    const d = deps(f.repo);
    const r = await seedGizliPortre(d, { dryRun: false });
    expect(r.created).toHaveLength(18);
    expect(f.products.size).toBe(18);
    expect(f.variants).toHaveLength(54);
    expect(f.links).toHaveLength(18);
    expect(d.uploadImage).toHaveBeenCalledTimes(36);
    expect(f.links[0]).toEqual({ collectionId: "col-1", productId: "p-gizli-portre-hollanda-buketi", position: 0 });
    expect(f.products.get("gizli-portre-orkide")?.images).toEqual(["https://cdn/orkide__normal.jpg", "https://cdn/orkide__foto.jpg"]);
  });

  it("ikinci çalıştırma kopya üretmez", async () => {
    const f = fakeRepo();
    await seedGizliPortre(deps(f.repo), { dryRun: false });
    const d2 = deps(f.repo);
    const r = await seedGizliPortre(d2, { dryRun: false });
    expect(r.created).toEqual([]);
    expect(r.skipped).toHaveLength(18);
    expect(f.products.size).toBe(18);
    expect(f.variants).toHaveLength(54);
    expect(d2.uploadImage).not.toHaveBeenCalled();
    expect(f.repo.createCollection).toHaveBeenCalledTimes(1);
  });

  it("eksik görselde hiçbir şey yazmadan stil adıyla durur", async () => {
    const f = fakeRepo();
    const d = deps(f.repo, ["orkide__foto.jpg"]);
    await expect(seedGizliPortre(d, { dryRun: false })).rejects.toThrow(/orkide/);
    expect(f.repo.insertProduct).not.toHaveBeenCalled();
    expect(d.uploadImage).not.toHaveBeenCalled();
  });

  it("dryRun hiçbir şey yazmaz ama oluşacakları listeler", async () => {
    const f = fakeRepo();
    const d = deps(f.repo);
    const r = await seedGizliPortre(d, { dryRun: true });
    expect(r.created).toHaveLength(18);
    expect(f.repo.insertProduct).not.toHaveBeenCalled();
    expect(f.repo.createCollection).not.toHaveBeenCalled();
    expect(d.uploadImage).not.toHaveBeenCalled();
  });

  it("ara adım başarısız olursa yarım ürünü siler, tekrar çalıştırma onu yeniden oluşturur", async () => {
    const f = fakeRepo();
    (f.repo.insertVariants as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("ağ hatası"));
    await expect(seedGizliPortre(deps(f.repo), { dryRun: false })).rejects.toThrow("ağ hatası");
    expect(f.repo.deleteProduct).toHaveBeenCalledWith("p-gizli-portre-hollanda-buketi");
    expect(f.products.has("gizli-portre-hollanda-buketi")).toBe(false);
    const r = await seedGizliPortre(deps(f.repo), { dryRun: false });
    expect(r.created).toContain("Gizli Portre — Hollanda Buketi");
  });

  it("koleksiyon pasif oluşturulur (ürünler açılmadan sitede görünmesin)", async () => {
    const f = fakeRepo();
    await seedGizliPortre(deps(f.repo), { dryRun: false });
    expect(f.repo.createCollection).toHaveBeenCalledWith(expect.objectContaining({ is_active: false }));
  });
});
