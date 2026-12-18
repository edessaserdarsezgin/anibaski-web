import { describe, expect, it } from "vitest";
import { paymentCost, refundedFee } from "./paymentCost";

const s = { cardFeeRate: 2.5, codFeeFixed: 10, codFeeRate: 1 };

describe("ödeme maliyeti", () => {
  it("kart: PayTR'ın gerçek kesintisi önce gelir", () => {
    expect(paymentCost({ paymentMethod: "credit_card", total: 249.8, paymentFee: 6.25 }, s)).toEqual({ fee: 6.25, estimated: false });
  });
  it("kart: PayTR verisi yoksa ayardaki oranla tahmin", () => {
    expect(paymentCost({ paymentMethod: "credit_card", total: 249.8, paymentFee: null }, s)).toEqual({ fee: 6.25, estimated: true });
  });
  it("kapıda: sabit + oran, her zaman ayardan", () => {
    expect(paymentCost({ paymentMethod: "cod", total: 300, paymentFee: null }, s)).toEqual({ fee: 13, estimated: true });
    expect(paymentCost({ paymentMethod: "cod", total: 300, paymentFee: null }, { cardFeeRate: 0, codFeeFixed: 0, codFeeRate: 0 }).fee).toBe(0);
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
