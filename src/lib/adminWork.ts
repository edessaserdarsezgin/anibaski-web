// Admin "bekleyen iş" sayaçları — tek kaynak: menü rozetleri + Genel Bakış.
// Sipariş sayıları yalnız tamamlanmış (kapıda ödeme ∨ ödenmiş) siparişleri sayar;
// yarım kalan kart ödemeleri sipariş listesinde de gizli olduğundan burada da sayılmaz.
import { createAdminClient } from "@/lib/supabase/server";

export const COMPLETED_ORDER_FILTER = `"paymentMethod".eq.cod,"paymentStatus".eq.paid`;

export type AdminWorkCounts = {
  PENDING: number;
  PREPARING: number;
  SHIPPED: number;
  CANCEL_REQUESTED: number;
  unansweredQuestions: number;
  /** Yayın için onay bekleyen ürün yorumu. */
  pendingReviews: number;
  /** Kartla ödenmiş, iptal edilmiş ama hiç iade yapılmamış sipariş. */
  unrefundedCancels: number;
  /** PayTR cevabı alınamamış, kontrol bekleyen iadeler (+ ilkinin siparişi, tek tıkla açmak için). */
  uncertainRefunds: number;
  uncertainRefundOrderId: string | null;
};

export async function getAdminWorkCounts(): Promise<AdminWorkCounts> {
  const db = createAdminClient();
  const statusCount = (s: string) =>
    db.from("orders").select("id", { count: "exact", head: true })
      .eq("status", s).or(COMPLETED_ORDER_FILTER);

  const [p, pr, sh, cr, q, rv, uc, ur] = await Promise.all([
    statusCount("PENDING"),
    statusCount("PREPARING"),
    statusCount("SHIPPED"),
    statusCount("CANCEL_REQUESTED"),
    db.from("product_questions").select("id", { count: "exact", head: true }).is("answer", null),
    db.from("product_reviews").select("id", { count: "exact", head: true }).eq("isApproved", false),
    db.from("orders").select("id", { count: "exact", head: true })
      .eq("status", "CANCELLED").eq("paymentMethod", "credit_card").eq("paymentStatus", "paid").eq("refunded_amount", 0),
    db.from("order_refunds").select("order_id", { count: "exact" }).eq("status", "pending").order("created_at").limit(1),
  ]);

  return {
    PENDING: p.count ?? 0,
    PREPARING: pr.count ?? 0,
    SHIPPED: sh.count ?? 0,
    CANCEL_REQUESTED: cr.count ?? 0,
    unansweredQuestions: q.count ?? 0,
    pendingReviews: rv.count ?? 0,
    unrefundedCancels: uc.count ?? 0,
    uncertainRefunds: ur.count ?? 0,
    uncertainRefundOrderId: (ur.data?.[0]?.order_id as string | undefined) ?? null,
  };
}
