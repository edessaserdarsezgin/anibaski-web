import { describe, it, expect } from "vitest";
import { filterAndSortProducts, foldTr, type AdminProductRow } from "./adminProductFilter";

const base: AdminProductRow = {
  id: "", name: "", slug: "", basePrice: 100, isActive: true, createdAt: "2026-01-01",
  categoryId: null, discount_percent: null, discount_starts_at: null, discount_ends_at: null,
  is_featured: false, requiresPhotoUpload: false, cod_allowed: true, metaDescription: "x",
  deactivated_by_category: null, orderCount: 0, categoryIds: [], collectionIds: [],
};
const p = (o: Partial<AdminProductRow>): AdminProductRow => ({ ...base, ...o });
const ids = (rows: AdminProductRow[]) => rows.map((r) => r.id);

const rows = [
  p({ id: "a", name: "Ahşap Çerçeve", slug: "ahsap-cerceve", basePrice: 300, createdAt: "2026-03-01", categoryIds: ["cer"], orderCount: 2 }),
  p({ id: "b", name: "Kupa", slug: "kupa", basePrice: 150, createdAt: "2026-02-01", categoryIds: ["kupa", "hediye"], is_featured: true, orderCount: 9 }),
  p({ id: "c", name: "Işıklı Tablo", slug: "isikli-tablo", basePrice: 900, createdAt: "2026-01-01", isActive: false, deactivated_by_category: "tab", metaDescription: null, collectionIds: ["gp"] }),
  p({ id: "d", name: "Magnet", slug: "magnet", basePrice: 50, createdAt: "2026-04-01", isActive: false, discount_percent: 20, cod_allowed: false, requiresPhotoUpload: true }),
];

describe("foldTr", () => {
  it("Türkçe karakterleri sadeleştirir", () => {
    expect(foldTr("ÇERÇEVE Işık Şeker Güzel Öykü")).toBe("cerceve isik seker guzel oyku");
  });
});

describe("filterAndSortProducts", () => {
  it("varsayılan: en yeni önce", () => {
    expect(ids(filterAndSortProducts(rows, {}))).toEqual(["d", "a", "b", "c"]);
  });
  it("arama Türkçe karakter duyarsız, slug'da da arar", () => {
    expect(ids(filterAndSortProducts(rows, { q: "cerceve" }))).toEqual(["a"]);
    expect(ids(filterAndSortProducts(rows, { q: "IŞIKLI" }))).toEqual(["c"]);
    expect(ids(filterAndSortProducts(rows, { q: "isikli-tab" }))).toEqual(["c"]);
  });
  it("kategori ek kategorilere de bakar", () => {
    expect(ids(filterAndSortProducts(rows, { categoryIds: ["hediye"] }))).toEqual(["b"]);
  });
  it("durum filtreleri", () => {
    expect(ids(filterAndSortProducts(rows, { status: "aktif" }))).toEqual(["a", "b"]);
    expect(ids(filterAndSortProducts(rows, { status: "pasif" }))).toEqual(["d", "c"]);
    expect(ids(filterAndSortProducts(rows, { status: "kategori" }))).toEqual(["c"]);
  });
  it("koleksiyon", () => {
    expect(ids(filterAndSortProducts(rows, { collectionId: "gp" }))).toEqual(["c"]);
  });
  it("özellikler birlikte (VE) uygulanır", () => {
    expect(ids(filterAndSortProducts(rows, { features: ["indirimli", "kapida_yok", "foto"] }))).toEqual(["d"]);
    expect(ids(filterAndSortProducts(rows, { features: ["one"] }))).toEqual(["b"]);
    expect(ids(filterAndSortProducts(rows, { features: ["seo"] }))).toEqual(["c"]);
  });
  it("süresi geçmiş indirim indirimli sayılmaz", () => {
    const r = [p({ id: "x", discount_percent: 10, discount_ends_at: "2026-01-01" })];
    expect(filterAndSortProducts(r, { features: ["indirimli"] }, new Date("2026-06-01"))).toEqual([]);
  });
  it("sıralamalar", () => {
    expect(ids(filterAndSortProducts(rows, { sort: "eski" }))).toEqual(["c", "b", "a", "d"]);
    expect(ids(filterAndSortProducts(rows, { sort: "ad" }))).toEqual(["a", "c", "b", "d"]);
    expect(ids(filterAndSortProducts(rows, { sort: "fiyat_artan" }))).toEqual(["d", "b", "a", "c"]);
    expect(ids(filterAndSortProducts(rows, { sort: "fiyat_azalan" }))).toEqual(["c", "a", "b", "d"]);
    expect(ids(filterAndSortProducts(rows, { sort: "cok_satan" }))).toEqual(["b", "a", "d", "c"]);
  });
});
