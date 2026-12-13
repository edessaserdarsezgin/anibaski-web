import { describe, it, expect } from "vitest";
import { orderCreditsFor, nextCreditTier } from "./creditTiers";

const R = { start: 750, step: 250, max: 10 };

describe("orderCreditsFor", () => {
  it("başlangıcın altı 0", () => {
    expect(orderCreditsFor(0, R)).toBe(0);
    expect(orderCreditsFor(749.99, R)).toBe(0);
  });
  it("Serdar'ın tablosu: 750→1, 1000→2, 1250→3, 1500→4, 1750→5, 2000→6", () => {
    expect([750, 1000, 1250, 1500, 1750, 2000].map((a) => orderCreditsFor(a, R))).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it("kademe arası aşağı yuvarlar", () => {
    expect(orderCreditsFor(999.99, R)).toBe(1);
    expect(orderCreditsFor(1999, R)).toBe(5);
  });
  it("sipariş başına tavan 10", () => {
    expect(orderCreditsFor(3000, R)).toBe(10);
    expect(orderCreditsFor(50000, R)).toBe(10);
  });
  it("geçersiz kural ya da tutar 0 verir", () => {
    expect(orderCreditsFor(2000, { start: 0, step: 250, max: 10 })).toBe(0);
    expect(orderCreditsFor(2000, { start: 750, step: 0, max: 10 })).toBe(0);
    expect(orderCreditsFor(NaN, R)).toBe(0);
  });
});

describe("nextCreditTier", () => {
  it("başlangıç altı → ilk kademe", () => {
    expect(nextCreditTier(300, R)).toEqual({ threshold: 750, credits: 1 });
  });
  it("kademe içinde → bir sonraki", () => {
    expect(nextCreditTier(750, R)).toEqual({ threshold: 1000, credits: 2 });
    expect(nextCreditTier(1100, R)).toEqual({ threshold: 1250, credits: 3 });
  });
  it("tavanda null", () => {
    expect(nextCreditTier(3000, R)).toBeNull();
  });
});
