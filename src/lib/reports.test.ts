import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
import { summarize, type ReportOrder, type ReportRefund } from "./reports";

const order = (total: number, extra: Partial<ReportOrder> = {}): ReportOrder => ({
  id: "o", createdAt: "2026-12-16", status: "DELIVERED", total, paymentMethod: "credit_card", paymentStatus: "paid", customerName: "x", ...extra,
});
const refund = (amount: number): ReportRefund => ({ id: "r", orderId: "o", at: "2026-12-16", amount, reason: "x", customerName: "x", authCode: null, refNum: null });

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
