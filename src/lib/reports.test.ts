import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
import { summarize, vatSummary, type ReportOrder, type ReportRefund } from "./reports";

const order = (total: number, extra: Partial<ReportOrder> = {}): ReportOrder => ({
  id: "o", createdAt: "2026-12-16", status: "DELIVERED", total, paymentMethod: "credit_card", paymentStatus: "paid", customerName: "x",
  net: total / 1.2, vat: total - total / 1.2, vatByRate: [{ rate: 20, net: total / 1.2, vat: total - total / 1.2 }], ...extra,
});
const refund = (amount: number, at = "2026-12-16"): ReportRefund => ({ id: "r", orderId: "o", at, amount, reason: "x", customerName: "x", authCode: null, refNum: null, vat: Math.round(amount / 6 * 100) / 100 });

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
