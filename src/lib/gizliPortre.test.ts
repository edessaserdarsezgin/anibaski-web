import { describe, it, expect } from "vitest";
import { GIZLI_PORTRE_STYLES, GIZLI_PORTRE_COLLECTION_SLUG, buildGizliPortreProduct } from "./gizliPortre";

describe("GIZLI_PORTRE_STYLES", () => {
  it("18 stil, ilk Hollanda Buketi, slug'lar tekil", () => {
    expect(GIZLI_PORTRE_STYLES).toHaveLength(18);
    expect(GIZLI_PORTRE_STYLES[0]).toEqual({ slug: "hollanda-buketi", name: "Hollanda Buketi" });
    expect(new Set(GIZLI_PORTRE_STYLES.map(s => s.slug)).size).toBe(18);
  });

  it("koleksiyon slug'ı sabit", () => {
    expect(GIZLI_PORTRE_COLLECTION_SLUG).toBe("gizli-portre");
  });
});

describe("buildGizliPortreProduct", () => {
  const { product, variants } = buildGizliPortreProduct({ slug: "orkide", name: "Orkide" });

  it("ürün alanları spec'teki değerlerle", () => {
    expect(product).toMatchObject({
      name: "Gizli Portre — Orkide",
      slug: "gizli-portre-orkide",
      basePrice: 1900,
      cod_allowed: false,
      isActive: false,
      requiresPhotoUpload: true,
      photoCount: 1,
      categoryId: "d90afb80-c40f-4592-9f3a-a5b3a9c68abe",
      length_cm: 62, width_cm: 62, height_cm: 6, weight_kg: 1.5,
    });
  });

  it("üç kare ölçü seçeneği, fiyat farkları 0/500/1000", () => {
    expect(variants).toHaveLength(3);
    expect(variants.map(v => v.priceAddon)).toEqual([0, 500, 1000]);
    expect(variants.every(v => v.type === "Boyut")).toBe(true);
    expect(variants.map(v => v.label)).toEqual(["40 × 40 cm", "50 × 50 cm", "60 × 60 cm"]);
  });

  it("açıklama 10–12 tasarım sözünü ve cayma hakkı notunu içerir, stil adını anar", () => {
    expect(product.description).toContain("10–12");
    expect(product.description).toContain("cayma hakkı");
    expect(product.description).toContain("Orkide");
    expect(product.metaTitle).toContain("Orkide");
  });

  it("tasarım süresi 2–3 saat, onaydan sonra baskı; sipariş sonrası not aynı sözü verir", () => {
    expect(product.description).toContain("2–3 saat");
    expect(product.description).toMatch(/onayladığınızda baskıya/);
    expect(product.order_note).toContain("2–3 saat");
    expect(product.order_note).toContain("mesai saatlerinde");
    expect(product.description).toContain("mesai saatlerinde");
    expect(product.order_note).toMatch(/onayladığınızda baskıya/);
  });
});

describe("GIZLI_PORTRE_LOOKS", () => {
  it("her stilin kendine özgü açılış cümlesi var", async () => {
    const { GIZLI_PORTRE_LOOKS } = await import("./gizliPortre");
    const descs = GIZLI_PORTRE_STYLES.map((s) => buildGizliPortreProduct(s).product.description);
    expect(GIZLI_PORTRE_STYLES.every((s) => GIZLI_PORTRE_LOOKS[s.slug])).toBe(true);
    expect(new Set(descs.map((d) => d.split("\n")[0])).size).toBe(GIZLI_PORTRE_STYLES.length);
  });
});
