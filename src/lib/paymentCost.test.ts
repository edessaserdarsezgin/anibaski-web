import { describe, expect, it } from "vitest";
import { paymentCost } from "./paymentCost";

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
