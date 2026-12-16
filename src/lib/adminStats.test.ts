import { describe, expect, it } from "vitest";
import { aggregateCancellations, aggregateCoupons, aggregateDiscount, leastSoldProducts } from "./adminStats";

const card = (paymentStatus: string, status: string, total = 100) => ({ paymentMethod: "credit_card", paymentStatus, status, total });
const cod = (status: string, total = 100) => ({ paymentMethod: "cod", paymentStatus: "pending", status, total });
const order = (discountCode: string | null, discountAmount: number | null) => ({
  total: 100, discountCode, discountAmount, source: "direct", paymentMethod: "cod", paymentStatus: "pending", status: "PENDING",
});

describe("iptal özeti", () => {
  it("yarım kalan kart denemesi ne iptal ne sipariş sayılır", () => {
    const r = aggregateCancellations([card("paid", "CANCELLED", 250), card("failed", "PENDING"), cod("CANCELLED", 50), cod("DELIVERED")]);
    expect(r.count).toBe(2);
    expect(r.total).toBe(300);
    expect(r.rate).toBeCloseTo(2 / 3);
  });
  it("sipariş yoksa oran 0", () => {
    expect(aggregateCancellations([]).rate).toBe(0);
  });
});

describe("indirim kullanımı", () => {
  it("kodsuz sepet indirimi de indirimli sayılır, tek satırda toplanır", () => {
    const orders = [order("YAZ10", 10), order(null, 20), order(null, 5), order(null, null)];
    expect(aggregateDiscount(orders)).toMatchObject({ discountedCount: 3, totalDiscount: 35 });
    expect(aggregateCoupons(orders)).toEqual([
      { code: null, count: 2, discount: 25 },
      { code: "YAZ10", count: 1, discount: 10 },
    ]);
  });
});

describe("en az satanlar", () => {
  it("hiç satmayan ürün başta; iptal ve ödenmemiş satış sayılmaz", () => {
    const products = [{ id: "a", name: "A", slug: "a" }, { id: "b", name: "B", slug: "b" }, { id: "c", name: "C", slug: "c" }];
    const items = [
      { productId: "a", quantity: 3, order: card("paid", "DELIVERED") },
      { productId: "b", quantity: 1, order: cod("PENDING") },
      { productId: "c", quantity: 9, order: card("paid", "CANCELLED") },
      { productId: "c", quantity: 9, order: card("failed", "PENDING") },
    ];
    const r = leastSoldProducts(products, items);
    expect(r.items.map((p) => [p.slug, p.quantity])).toEqual([["c", 0], ["b", 1], ["a", 3]]);
    expect(r.unsold).toBe(1);
  });
});
