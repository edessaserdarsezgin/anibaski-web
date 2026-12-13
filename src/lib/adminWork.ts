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
};

export async function getAdminWorkCounts(): Promise<AdminWorkCounts> {
  const db = createAdminClient();
  const statusCount = (s: string) =>
    db.from("orders").select("id", { count: "exact", head: true })
      .eq("status", s).or(COMPLETED_ORDER_FILTER);

  const [p, pr, sh, cr, q] = await Promise.all([
    statusCount("PENDING"),
    statusCount("PREPARING"),
    statusCount("SHIPPED"),
    statusCount("CANCEL_REQUESTED"),
    db.from("product_questions").select("id", { count: "exact", head: true }).is("answer", null),
  ]);

  return {
    PENDING: p.count ?? 0,
    PREPARING: pr.count ?? 0,
    SHIPPED: sh.count ?? 0,
    CANCEL_REQUESTED: cr.count ?? 0,
    unansweredQuestions: q.count ?? 0,
  };
}
