import { describe, expect, it } from "vitest";
import { orderVat, parseVatRate, refundVat, resolveVatRate, vatOfGross, type CategoryVat } from "./vat";

describe("KDV dahil tutardan KDV", () => {
  it("%20: 120 → 20, 249,80 → 41,63", () => {
    expect(vatOfGross(120, 20)).toBe(20);
    expect(vatOfGross(249.8, 20)).toBe(41.63);
  });
  it("%0 ve 0 tutar", () => {
    expect(vatOfGross(100, 0)).toBe(0);
    expect(vatOfGross(0, 20)).toBe(0);
  });
});

describe("oran girişi", () => {
  it("boş = üstten, geçerli sayı, geçersiz", () => {
    expect(parseVatRate("")).toBeNull();
    expect(parseVatRate("10")).toBe(10);
    expect(parseVatRate(20)).toBe(20);
    expect(parseVatRate("1,5")).toBe(1.5);
    for (const v of ["-1", "101", "abc", "1,234"]) expect(parseVatRate(v)).toBeUndefined();
  });
});

describe("oran çözümü: ürün → kategori → üst → genel", () => {
  const cats = new Map<string, CategoryVat>([
    ["ust", { parentId: null, vat_rate: 10 }],
    ["alt", { parentId: "ust", vat_rate: null }],
    ["bos", { parentId: null, vat_rate: null }],
  ]);
  it("ürün oranı her şeyin önünde (0 dahil)", () => {
    expect(resolveVatRate(1, "alt", cats, 20)).toBe(1);
    expect(resolveVatRate(0, "alt", cats, 20)).toBe(0);
  });
  it("kategori yoksa üst kategori, o da yoksa genel", () => {
    expect(resolveVatRate(null, "alt", cats, 20)).toBe(10);
    expect(resolveVatRate(null, "bos", cats, 20)).toBe(20);
    expect(resolveVatRate(null, null, cats, 20)).toBe(20);
  });
  it("döngülü veride takılmaz", () => {
    const loop = new Map<string, CategoryVat>([["a", { parentId: "b", vat_rate: null }], ["b", { parentId: "a", vat_rate: null }]]);
    expect(resolveVatRate(null, "a", loop, 20)).toBe(20);
  });
});

describe("sipariş KDV dökümü", () => {
  it("tek ürün + kargo, indirim yok: toplam brüt = sipariş tutarı", () => {
    const r = orderVat({ items: [{ label: "Baskı", unitPrice: 179.9, quantity: 1, rate: 20 }], discount: 0, shippingFee: 69.9, codFee: 0, feeRate: 20 });
    expect(r.gross).toBe(249.8);
    expect(r.vat).toBe(41.63);
    expect(r.net).toBe(208.17);
    expect(r.lines.map((l) => l.label)).toEqual(["Baskı", "Kargo"]);
  });
  it("indirim ürünlere oranla dağıtılır, kuruş farkı kalmaz", () => {
    const r = orderVat({
      items: [{ label: "A", unitPrice: 100, quantity: 1, rate: 20 }, { label: "B", unitPrice: 50, quantity: 1, rate: 20 }],
      discount: 10, shippingFee: 0, codFee: 0, feeRate: 20,
    });
    expect(r.lines.map((l) => l.gross)).toEqual([93.33, 46.67]);
    expect(r.gross).toBe(140);
  });
  it("farklı oranlar ayrı dökümde; kapıda bedeli ayrı satır", () => {
    const r = orderVat({
      items: [{ label: "A", unitPrice: 120, quantity: 1, rate: 20 }, { label: "B", unitPrice: 110, quantity: 1, rate: 10 }],
      discount: 0, shippingFee: 0, codFee: 49.9, feeRate: 20,
    });
    expect(r.byRate).toEqual([{ rate: 20, net: 141.58, vat: 28.32 }, { rate: 10, net: 100, vat: 10 }]);
    expect(r.lines.at(-1)?.label).toBe("Kapıda ödeme bedeli");
  });
  it("0 ₺ satırlar (kredi baskısı) dökümde yer almaz", () => {
    const r = orderVat({ items: [{ label: "Kredi", unitPrice: 0, quantity: 1, rate: 20 }], discount: 0, shippingFee: 69.9, codFee: 0, feeRate: 20 });
    expect(r.lines.map((l) => l.label)).toEqual(["Kargo"]);
  });
  it("indirim ürün toplamını aşamaz", () => {
    const r = orderVat({ items: [{ label: "A", unitPrice: 50, quantity: 1, rate: 20 }], discount: 80, shippingFee: 0, codFee: 0, feeRate: 20 });
    expect(r.gross).toBe(0);
  });
});

describe("iadenin KDV'si", () => {
  it("siparişin KDV oranıyla orantılı", () => {
    expect(refundVat(249.8, { gross: 249.8, vat: 41.63 })).toBe(41.63);
    expect(refundVat(50, { gross: 249.8, vat: 41.63 })).toBe(8.33);
    expect(refundVat(50, { gross: 0, vat: 0 })).toBe(0);
  });
});
