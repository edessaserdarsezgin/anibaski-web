import { notifyOrderStatus } from "@/lib/notify";
import { deleteFromR2 } from "@/lib/r2";
import { grantOrderCredits, revokeOrderCredits, refundOrderCredits, creditBaseOf } from "@/lib/studioCredits";
import type { createAdminClient } from "@/lib/supabase/server";

type AdminClient = { supabase: ReturnType<typeof createAdminClient> };

// SHIPPED yalnızca tracking endpoint'inden set edilir; buradan seçilemez.
export const VALID_ORDER_STATUSES = ["PENDING", "PREPARING", "DELIVERED", "CANCELLED", "CANCEL_REQUESTED"];

/**
 * Tek bir siparişin durumunu günceller + yan etkileri uygular
 * (DELIVERED→deliveredAt + kapıda ödemede kredi, CANCELLED→kredi geri al, PREPARING→R2 foto sil, WhatsApp bildirim).
 * Hem tekli route hem toplu güncelleme bu fonksiyonu kullanır (DRY).
 */
export async function updateOrderStatus(admin: AdminClient, id: string, status: string) {
  if (!VALID_ORDER_STATUSES.includes(status)) {
    return { ok: false as const, error: "Invalid status", code: 400 };
  }

  const { data: current } = await admin.supabase
    .from("orders")
    .select('"userId", "addressId", "trackingCode", status')
    .eq("id", id)
    .single();

  if (!current) return { ok: false as const, error: "Not found", code: 404 };
  const prevStatus = current.status;

  const patch: { status: string; deliveredAt?: string } =
    status === "DELIVERED" && prevStatus !== "DELIVERED"
      ? { status, deliveredAt: new Date().toISOString() }
      : { status };

  const { data: order, error } = await admin.supabase
    .from("orders")
    .update(patch)
    .eq("id", id)
    .select()
    .single();

  if (error) return { ok: false as const, error: error.message, code: 500 };

  // Kredi: kapıda ödemede para teslimde alınır → kredi teslimde verilir (PayTR'de ödeme onayında verildi).
  // İptalde o siparişten gelen kullanılmamış kredi geri alınır. İkisi de idempotent; hata akışı bozmasın.
  try {
    if (status === "DELIVERED" && prevStatus !== "DELIVERED" && order.paymentMethod === "cod") {
      await grantOrderCredits(order.userId, creditBaseOf(order), id);
    } else if (status === "CANCELLED" && prevStatus !== "CANCELLED") {
      await revokeOrderCredits(id);
      // Kredi baskı: kredi düşülmüşse (kapıda ödeme ya da ödenmiş kart) iade et
      if (order.credits_used > 0 && (order.paymentMethod === "cod" || order.paymentStatus === "paid")) {
        await refundOrderCredits(order.userId, id, order.credits_used);
      }
    }
  } catch (e) {
    console.error("[order-status] kredi:", e);
  }

  // PREPARING'e geçince fotoğrafları R2'den sil — admin indirdi, artık gerekmez.
  if (status === "PREPARING" && prevStatus !== "PREPARING") {
    const { data: items } = await admin.supabase
      .from("order_items")
      .select("uploadedImages")
      .eq("orderId", id);
    const paths = (items ?? []).flatMap((it) => (it.uploadedImages as string[] | null) ?? []);
    deleteFromR2(paths).catch((e) => console.error("[upload-purge] R2 sil hatası:", e));
    admin.supabase.from("orders").update({ photosPurgedAt: new Date().toISOString() }).eq("id", id).then(() => {});
  }

  // Müşteri bildirimi (kanal: admin › Bildirimler) — fire-and-forget, yanıtı bekletmez
  if (current.userId) {
    notifyOrderStatus({ orderId: id, userId: current.userId, addressId: current.addressId ?? null, prevStatus, status })
      .catch((e) => console.error("[order-status] bildirim:", e));
  }

  return { ok: true as const, order };
}
