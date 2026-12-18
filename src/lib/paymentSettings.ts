// Ödeme sağlayıcı (sunucu): maliyet ayarları + PayTR'dan gerçek komisyonun siparişe yazılması.
import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/server";
import { CACHE_TTL } from "@/lib/cacheTtl";
import { queryPaytrStatus } from "@/lib/paytr/status";
import { normalizeShippingTiers, normalizeTiers, type PaymentSettings } from "@/lib/paymentCost";

export const PAYMENT_SETTINGS_TAG = "payment-settings";

export async function readPaymentSettings(): Promise<PaymentSettings> {
  const { data } = await createAdminClient()
    .from("payment_settings").select("card_fee_rate, cod_fee_tiers, shipping_cost_tiers").eq("id", 1).maybeSingle();
  return {
    cardFeeRate: Number(data?.card_fee_rate ?? 0),
    codFeeTiers: normalizeTiers(data?.cod_fee_tiers) ?? [],
    shippingCostTiers: normalizeShippingTiers(data?.shipping_cost_tiers) ?? [],
  };
}

export const getPaymentSettings = unstable_cache(readPaymentSettings, ["payment-settings"], {
  tags: [PAYMENT_SETTINGS_TAG], revalidate: CACHE_TTL.content,
});

/** Siparişin PayTR kesintisini çekip yazar. Hata fırlatmaz; PayTR cevap vermezse sonra yeniden denenir. */
export async function syncPaymentFee(orderId: string, merchantOid: string): Promise<boolean> {
  const st = await queryPaytrStatus(merchantOid);
  if (!st?.fee) return false;
  const { error } = await createAdminClient().from("orders").update({
    payment_fee: st.fee.fee, payment_fee_rate: st.fee.rate, payment_net: st.fee.net,
    payment_fee_synced_at: new Date().toISOString(),
  }).eq("id", orderId);
  return !error;
}

/** Komisyonu henüz çekilmemiş ödenmiş kart siparişleri (raporlar açılınca tamamlanır). */
export async function syncMissingPaymentFees(limit = 20): Promise<number> {
  const { data } = await createAdminClient().from("orders")
    .select('id, "paymentRef"')
    .eq("paymentStatus", "paid").neq("paymentMethod", "cod")
    .is("payment_fee", null).not("paymentRef", "is", null)
    .order("createdAt", { ascending: false }).limit(limit);
  const done = await Promise.all((data ?? []).map((o) => syncPaymentFee(o.id, o.paymentRef as string)));
  return done.filter(Boolean).length;
}

/** En son çekilen gerçek PayTR oranı (ayar sayfasında yol gösterir). */
export async function lastPaytrFeeRate(): Promise<number | null> {
  const { data } = await createAdminClient().from("orders")
    .select("payment_fee_rate").not("payment_fee_rate", "is", null)
    .order("payment_fee_synced_at", { ascending: false }).limit(1).maybeSingle();
  return data?.payment_fee_rate != null ? Number(data.payment_fee_rate) : null;
}
