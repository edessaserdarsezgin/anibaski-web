import { describe, expect, it } from "vitest";
import { codFee, normalizeTiers, paymentCost, refundedFee } from "./paymentCost";

// hepsiJET (Navlungo Hepsijet_202602) kapıda ödeme ücretleri
const HEPSIJET = [
  { upTo: 501, fixed: 18, rate: 0 }, { upTo: 1001, fixed: 30, rate: 0 }, { upTo: 2001, fixed: 48, rate: 0 },
  { upTo: 3001, fixed: 66, rate: 0 }, { upTo: 4001, fixed: 102, rate: 0 }, { upTo: 5001, fixed: 120, rate: 0 },
  { upTo: null, fixed: 0, rate: 2 },
];
const s = { cardFeeRate: 2.5, codFeeTiers: HEPSIJET };

describe("ödeme maliyeti", () => {
  it("kart: PayTR'ın gerçek kesintisi önce gelir", () => {
    expect(paymentCost({ paymentMethod: "credit_card", total: 249.8, paymentFee: 6.25 }, s)).toEqual({ fee: 6.25, estimated: false });
  });
  it("kart: PayTR verisi yoksa ayardaki oranla tahmin", () => {
    expect(paymentCost({ paymentMethod: "credit_card", total: 249.8, paymentFee: null }, s)).toEqual({ fee: 6.25, estimated: true });
  });
  it("kapıda: tutara göre kademe, her zaman ayardan", () => {
    expect(paymentCost({ paymentMethod: "cod", total: 300, paymentFee: null }, s)).toEqual({ fee: 18, estimated: true });
    expect(paymentCost({ paymentMethod: "cod", total: 300, paymentFee: null }, { cardFeeRate: 0, codFeeTiers: [] }).fee).toBe(0);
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
