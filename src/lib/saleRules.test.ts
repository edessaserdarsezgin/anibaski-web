import { describe, expect, it } from "vitest";
import { isCountedSale, isFulfilledSale } from "./saleRules";

const card = (paymentStatus: string, status = "PENDING") => ({ paymentMethod: "credit_card", paymentStatus, status });
const cod = (status: string) => ({ paymentMethod: "cod", paymentStatus: "pending", status });

describe("satış kuralı", () => {
  it("kart: yalnız ödenmiş sayılır; iptal edilse de ciroda kalır (iade ayrı düşülür)", () => {
    expect(isCountedSale(card("paid"))).toBe(true);
    expect(isCountedSale(card("paid", "CANCELLED"))).toBe(true);
    expect(isCountedSale(card("failed"))).toBe(false);
    expect(isCountedSale(card("pending"))).toBe(false);
  });
  it("kapıda ödeme: iptal edilen sayılmaz", () => {
    expect(isCountedSale(cod("PENDING"))).toBe(true);
    expect(isCountedSale(cod("DELIVERED"))).toBe(true);
    expect(isCountedSale(cod("CANCELLED"))).toBe(false);
  });
  it("ürün adedi: iptal edilen hiçbir sipariş sayılmaz", () => {
    expect(isFulfilledSale(card("paid", "CANCELLED"))).toBe(false);
    expect(isFulfilledSale(card("paid", "DELIVERED"))).toBe(true);
    expect(isFulfilledSale(cod("CANCELLED"))).toBe(false);
  });
});
