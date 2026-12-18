import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
import { summarize, vatSummary, paymentSummary, type ReportOrder, type ReportRefund } from "./reports";

const order = (total: number, extra: Partial<ReportOrder> = {}): ReportOrder => ({
  id: "o", createdAt: "2026-12-16", status: "DELIVERED", total, paymentMethod: "credit_card", paymentStatus: "paid", customerName: "x",
  net: total / 1.2, vat: total - total / 1.2, vatByRate: [{ rate: 20, net: total / 1.2, vat: total - total / 1.2 }], paymentFee: null, desi: null, desiComplete: false, ...extra,
});
const refund = (amount: number, at = "2026-12-16"): ReportRefund => ({ id: "r", orderId: "o", at, amount, reason: "x", customerName: "x", authCode: null, refNum: null, vat: Math.round(amount / 6 * 100) / 100, orderTotal: 249.8, orderFee: 6.25 });

describe("summarize — iadeler ayrı kalem", () => {
  it("brüt, iade ve net ayrı hesaplanır", () => {
    const s = summarize([order(249.8), order(100)], [refund(50), refund(199.8)]);
    expect(s.revenue).toBeCloseTo(349.8);
    expect(s.refundTotal).toBeCloseTo(249.8);
    expect(s.refundCount).toBe(2);
    expect(s.net).toBe(100);
  });
  it("iade yoksa net = brüt; ödenmemiş kart siparişi sayılmaz", () => {
    const s = summarize([order(100), order(80, { paymentStatus: "failed" })]);
    expect(s.refundTotal).toBe(0);
    expect(s.net).toBe(100);
    expect(s.count).toBe(1);
  });
});

describe("vatSummary — aylık KDV", () => {
  it("satış KDV'si sipariş ayına, iade KDV'si iade ayına yazılır", () => {
    const v = vatSummary(
      [order(120, { createdAt: "2026-11-30T22:30:00Z" }), order(240, { createdAt: "2026-11-10T10:00:00Z" })],
      [refund(60, "2026-12-02T10:00:00Z")],
    );
    // 30 Kas 22:30 UTC = 1 Ara İstanbul
    expect(v.months.map((m) => m.month)).toEqual(["2026-12", "2026-11"]);
    const [dec, nov] = v.months;
    expect(dec.vat).toBe(20);
    expect(dec.refundVat).toBe(10);
    expect(dec.netVat).toBe(10);
    expect(nov.vat).toBe(40);
    expect(v.netVat).toBe(50);
    expect(v.byRate).toEqual([{ rate: 20, net: 300, vat: 60 }]);
  });
  it("ciroya girmeyen sipariş KDV'ye de girmez", () => {
    const v = vatSummary([order(120, { paymentStatus: "failed" }), order(120, { paymentMethod: "cod", paymentStatus: null, status: "CANCELLED" })]);
    expect(v.vat).toBe(0);
    expect(v.months).toEqual([]);
  });
});

describe("paymentSummary — elinize geçen", () => {
  const set = { cardFeeRate: 2.5, codFeeTiers: [{ upTo: null, fixed: 10, rate: 0 }], shippingCostTiers: [] };
  it("brüt − iade − kart komisyonu − kapıda tahsilat ücreti", () => {
    const p = paymentSummary(
      [order(249.8, { paymentFee: 6.25 }), order(100), order(200, { paymentMethod: "cod", paymentStatus: null })],
      [refund(50)], set,
    );
    expect(p.gross).toBe(549.8);
    expect(p.cardFee).toBe(8.75);          // 6,25 gerçek + 2,50 tahmini
    expect(p.cardFeeEstimated).toBe(2.5);
    expect(p.codFee).toBe(10);
    expect(p.feeReturned).toBe(1.25);      // 50 / 249,80 × 6,25
    expect(p.received).toBe(482.3);
  });
  it("tam iadede komisyon geri döner: elinize geçen 0", () => {
    const p = paymentSummary([order(249.8, { paymentFee: 6.25 })], [refund(249.8)], set);
    expect(p.feeReturned).toBe(6.25);
    expect(p.received).toBe(0);
  });
  it("iptal edilen kapıda sipariş maliyete girmez", () => {
    const p = paymentSummary([order(200, { paymentMethod: "cod", paymentStatus: null, status: "CANCELLED" })], [], set);
    expect(p.codCount).toBe(0);
    expect(p.received).toBe(0);
  });
});

describe("paymentSummary — kargo maliyeti", () => {
  const tiers = [{ upTo: 2.1, fixed: 109, perDesi: 0 }, { upTo: null, fixed: 155, perDesi: 0 }];
  const set = { cardFeeRate: 0, codFeeTiers: [], shippingCostTiers: tiers };
  it("gönderilen siparişlerin kargosu düşülür; desisi bilinmeyen en düşük kademe, tahmini", () => {
    const p = paymentSummary([
      order(300, { desi: 1, desiComplete: true }),
      order(300, { desi: 5, desiComplete: true }),
      order(300),
      order(300, { status: "CANCELLED" }),
    ], [], set);
    expect(p.shipping).toBe(373);
    expect(p.shippingCount).toBe(3);
    expect(p.shippingEstimatedCount).toBe(1);
    expect(p.received).toBe(1200 - 373);
  });
  it("tarife girilmemişse kargo düşülmez", () => {
    expect(paymentSummary([order(300)], [], { ...set, shippingCostTiers: [] }).shipping).toBe(0);
  });
});
