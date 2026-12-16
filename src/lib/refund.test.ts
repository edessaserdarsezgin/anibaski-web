import { describe, expect, it } from "vitest";
import { parseRefundAmount, refundAmountError, refundableRemaining } from "./refund";

describe("parseRefundAmount", () => {
  it("Türkçe ve noktalı biçimleri okur", () => {
    expect(parseRefundAmount("249,80")).toBe(249.8);
    expect(parseRefundAmount("249.80")).toBe(249.8);
    expect(parseRefundAmount("1.249,80")).toBe(1249.8);
    expect(parseRefundAmount("1249")).toBe(1249);
    expect(parseRefundAmount(" 69,9 ₺ ")).toBe(69.9);
    expect(parseRefundAmount(249.8)).toBe(249.8);
  });
  it("geçersiz ve fazla ondalıklıyı reddeder", () => {
    expect(parseRefundAmount("")).toBeNull();
    expect(parseRefundAmount("abc")).toBeNull();
    expect(parseRefundAmount("10,555")).toBeNull();
    expect(parseRefundAmount("10.555")).toBeNull();
    expect(parseRefundAmount("-5")).toBeNull();
    expect(parseRefundAmount("1e3")).toBeNull();
    expect(parseRefundAmount(10.555)).toBeNull();
    expect(parseRefundAmount(Number.NaN)).toBeNull();
  });
});

describe("refund sınırları", () => {
  it("kalan tutarı kuruş hassasiyetinde hesaplar", () => {
    expect(refundableRemaining(249.8, 200)).toBe(49.8);
    expect(refundableRemaining(249.8, 249.8)).toBe(0);
  });
  it("sıfır, fazla ve geçersiz tutara hata verir", () => {
    expect(refundAmountError(null, 100)).toMatch(/Geçerli/);
    expect(refundAmountError(0, 100)).toMatch(/sıfırdan/);
    expect(refundAmountError(100.01, 100)).toMatch(/En fazla/);
    expect(refundAmountError(100, 100)).toBeNull();
  });
});
