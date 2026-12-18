import { describe, expect, it } from "vitest";
import { codFee, normalizeShippingTiers, normalizeTiers, paymentCost, refundedFee, shippingCost } from "./paymentCost";

// hepsiJET (Navlungo Hepsijet_202602) kapıda ödeme ücretleri
const HEPSIJET = [
  { upTo: 501, fixed: 18, rate: 0 }, { upTo: 1001, fixed: 30, rate: 0 }, { upTo: 2001, fixed: 48, rate: 0 },
  { upTo: 3001, fixed: 66, rate: 0 }, { upTo: 4001, fixed: 102, rate: 0 }, { upTo: 5001, fixed: 120, rate: 0 },
  { upTo: null, fixed: 0, rate: 2 },
];
const s = { cardFeeRate: 2.5, codFeeTiers: HEPSIJET, shippingCostTiers: [] };

describe("ödeme maliyeti", () => {
  it("kart: PayTR'ın gerçek kesintisi önce gelir", () => {
    expect(paymentCost({ paymentMethod: "credit_card", total: 249.8, paymentFee: 6.25 }, s)).toEqual({ fee: 6.25, estimated: false });
  });
  it("kart: PayTR verisi yoksa ayardaki oranla tahmin", () => {
    expect(paymentCost({ paymentMethod: "credit_card", total: 249.8, paymentFee: null }, s)).toEqual({ fee: 6.25, estimated: true });
  });
  it("kapıda: tutara göre kademe, her zaman ayardan", () => {
    expect(paymentCost({ paymentMethod: "cod", total: 300, paymentFee: null }, s)).toEqual({ fee: 18, estimated: true });
    expect(paymentCost({ paymentMethod: "cod", total: 300, paymentFee: null }, { cardFeeRate: 0, codFeeTiers: [], shippingCostTiers: [] }).fee).toBe(0);
  });
});

describe("iadede geri gelen komisyon", () => {
  it("tam iadede komisyonun tamamı, kısmide orantılı döner", () => {
    expect(refundedFee(249.8, 249.8, 6.25)).toBe(6.25);
    expect(refundedFee(50, 249.8, 6.25)).toBe(1.25);
    expect(refundedFee(300, 249.8, 6.25)).toBe(6.25);
    expect(refundedFee(50, 0, 6.25)).toBe(0);
  });
});

describe("kapıda tahsilat kademeleri", () => {
  it("sınır dahil, üstü sınırsız kademe yüzde", () => {
    expect(codFee(501, HEPSIJET)).toBe(18);
    expect(codFee(501.01, HEPSIJET)).toBe(30);
    expect(codFee(4500, HEPSIJET)).toBe(120);
    expect(codFee(10000, HEPSIJET)).toBe(200);
  });
  it("sınırsız kademe yoksa üstü 0", () => {
    expect(codFee(900, [{ upTo: 500, fixed: 18, rate: 0 }])).toBe(0);
  });
  it("girişi doğrular ve sıralar", () => {
    expect(normalizeTiers([{ upTo: "", fixed: "0", rate: "2" }, { upTo: "501", fixed: "18", rate: "" }]))
      .toEqual([{ upTo: 501, fixed: 18, rate: 0 }, { upTo: null, fixed: 0, rate: 2 }]);
    expect(normalizeTiers([{ upTo: null, fixed: 1, rate: 0 }, { upTo: null, fixed: 2, rate: 0 }])).toBeNull();
    expect(normalizeTiers([{ upTo: 500, fixed: -1, rate: 0 }])).toBeNull();
    expect(normalizeTiers([{ upTo: 500, fixed: 1, rate: 0 }, { upTo: 500, fixed: 2, rate: 0 }])).toBeNull();
    expect(normalizeTiers("x")).toBeNull();
  });
});

// hepsiJET desi ücretleri (Navlungo Hepsijet_202602); 40,1 üstü ilave desi başına 21 ₺
const HEPSIJET_KARGO = [
  { upTo: 2.1, fixed: 109, perDesi: 0 }, { upTo: 4.1, fixed: 110, perDesi: 0 }, { upTo: 10.1, fixed: 155, perDesi: 0 },
  { upTo: 20.1, fixed: 233, perDesi: 0 }, { upTo: 30.1, fixed: 315, perDesi: 0 }, { upTo: 40.1, fixed: 420, perDesi: 0 },
  { upTo: null, fixed: 420, perDesi: 21 },
];

describe("kargo maliyeti", () => {
  it("desi kademesi, sınır dahil", () => {
    expect(shippingCost(1, HEPSIJET_KARGO)).toBe(109);
    expect(shippingCost(2.1, HEPSIJET_KARGO)).toBe(109);
    expect(shippingCost(2.2, HEPSIJET_KARGO)).toBe(110);
    expect(shippingCost(40.1, HEPSIJET_KARGO)).toBe(420);
  });
  it("son kademede ilave desi ücreti (başlamış desi tam sayılır)", () => {
    expect(shippingCost(41, HEPSIJET_KARGO)).toBe(441);
    expect(shippingCost(42.1, HEPSIJET_KARGO)).toBe(462);
  });
  it("tarife yoksa null", () => {
    expect(shippingCost(1, [])).toBeNull();
  });
  it("girişi doğrular", () => {
    expect(normalizeShippingTiers([{ upTo: "", fixed: "420", perDesi: "21" }, { upTo: "2,1", fixed: "109", perDesi: "" }]))
      .toEqual([{ upTo: 2.1, fixed: 109, perDesi: 0 }, { upTo: null, fixed: 420, perDesi: 21 }]);
    expect(normalizeShippingTiers([{ upTo: 2, fixed: 1, perDesi: -1 }])).toBeNull();
  });
});
