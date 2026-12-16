// Sipariş iadesi: DB'de kilitli rezervasyon → PayTR iade isteği → sonucu işle → müşteriye haber.
// Tutar/eşzamanlılık korumaları DB fonksiyonlarında (reserve_order_refund / complete_order_refund);
// burada yalnız akış ve Türkçe hata mesajları var.
import { createAdminClient } from "@/lib/supabase/server";
import { requestPaytrRefund } from "@/lib/paytr/refund";
import { notifyRefund } from "@/lib/notify";

const DB_ERRORS: Record<string, string> = {
  ORDER_NOT_FOUND: "Sipariş bulunamadı.",
  NOT_REFUNDABLE: "Bu sipariş kartla ödenmemiş ya da ödemesi tamamlanmamış; iade yapılamaz.",
  INVALID_AMOUNT: "Geçerli bir tutar girin (en fazla 2 ondalık).",
  REASON_REQUIRED: "İade sebebini yazın.",
  REFUND_IN_PROGRESS: "Bu siparişte sonucu bekleyen bir iade var. Önce onu sonuçlandırın.",
  AMOUNT_EXCEEDS: "Tutar, iade edilebilir kalan tutarı aşıyor.",
  REFUND_NOT_FOUND: "İade kaydı bulunamadı.",
  REFUND_ALREADY_RESOLVED: "Bu iade zaten sonuçlanmış.",
};

function dbError(e: { message?: string } | null): string {
  const code = Object.keys(DB_ERRORS).find((k) => e?.message?.includes(k));
  return code ? DB_ERRORS[code] : "İşlem kaydedilemedi.";
}

export type RefundOutcome =
  | { ok: true; state: "success" }
  | { ok: false; state: "rejected" | "pending" | "invalid"; message: string };

export async function refundOrder(p: { orderId: string; amount: number; reason: string; adminId: string }): Promise<RefundOutcome> {
  const db = createAdminClient();
  const { data: reserved, error } = await db.rpc("reserve_order_refund", {
    p_order_id: p.orderId, p_amount: p.amount, p_reason: p.reason, p_admin: p.adminId,
  });
  if (error || !reserved) return { ok: false, state: "invalid", message: dbError(error) };
  const refund = reserved as { id: string; reference_no: string };

  const { data: order } = await db.from("orders").select(`"paymentRef"`).eq("id", p.orderId).single();
  const result = await requestPaytrRefund({ merchantOid: order!.paymentRef as string, amount: p.amount, referenceNo: refund.reference_no });

  if (result.kind === "unknown") {
    // Para çıkmış olabilir: kayıt beklemede kalır (yeni iadeyi kilitler), admin PayTR panelinden bakıp sonuçlandırır.
    await db.from("order_refunds").update({ error_message: result.message }).eq("id", refund.id);
    console.error(`[refund] belirsiz sonuç (order ${p.orderId}):`, result.message);
    return { ok: false, state: "pending", message: `${result.message} İade PayTR'da gerçekleşmiş olabilir; PayTR panelinden kontrol edip sonucu işaretleyin.` };
  }

  const success = result.kind === "success";
  const { error: doneErr } = await db.rpc("complete_order_refund", {
    p_refund_id: refund.id, p_success: success, p_error: success ? null : result.message, p_admin: p.adminId,
  });
  if (doneErr) {
    console.error(`[refund] sonuç kaydedilemedi (refund ${refund.id}):`, doneErr);
    return { ok: false, state: "pending", message: "PayTR cevap verdi ama sonuç kaydedilemedi. Kayıt beklemede; PayTR panelinden kontrol edip işaretleyin." };
  }
  if (!success) return { ok: false, state: "rejected", message: result.message };

  notifyRefund({ orderId: p.orderId, amount: p.amount }).catch((e) => console.error("[refund] bildirim:", e));
  return { ok: true, state: "success" };
}

/** Beklemede kalan iadeyi admin, PayTR panelinde gördüğüne göre elle sonuçlandırır. */
export async function resolvePendingRefund(p: { orderId: string; refundId: string; success: boolean; adminId: string }): Promise<RefundOutcome> {
  const db = createAdminClient();
  const { data: r } = await db.from("order_refunds").select("order_id, amount, status").eq("id", p.refundId).single();
  if (!r || r.order_id !== p.orderId) return { ok: false, state: "invalid", message: DB_ERRORS.REFUND_NOT_FOUND };
  const { error } = await db.rpc("complete_order_refund", {
    p_refund_id: p.refundId, p_success: p.success,
    p_error: p.success ? null : "PayTR panelinde görünmedi (elle kapatıldı).", p_admin: p.adminId,
  });
  if (error) return { ok: false, state: "invalid", message: dbError(error) };
  if (p.success) notifyRefund({ orderId: p.orderId, amount: Number(r.amount) }).catch((e) => console.error("[refund] bildirim:", e));
  return { ok: true, state: "success" };
}
