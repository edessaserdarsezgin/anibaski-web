// KDV ayarları (sunucu): genel oran + kargo/hizmet bedeli oranı, ve sipariş anı oran çözücüsü.
import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/server";
import { CACHE_TTL } from "@/lib/cacheTtl";
import { resolveVatRate, type CategoryVat } from "@/lib/vat";

export const TAX_SETTINGS_TAG = "tax-settings";

export type TaxSettings = { defaultVatRate: number; feeVatRate: number };

/** Satır yoksa (olmamalı; migration ekler) yasal genel oran %20. */
const FALLBACK: TaxSettings = { defaultVatRate: 20, feeVatRate: 20 };

export async function readTaxSettings(): Promise<TaxSettings> {
  const { data } = await createAdminClient()
    .from("tax_settings").select("default_vat_rate, fee_vat_rate").eq("id", 1).maybeSingle();
  if (!data) return FALLBACK;
  return { defaultVatRate: Number(data.default_vat_rate), feeVatRate: Number(data.fee_vat_rate) };
}

export const getTaxSettings = unstable_cache(readTaxSettings, ["tax-settings"], {
  tags: [TAX_SETTINGS_TAG], revalidate: CACHE_TTL.pricing,
});

/**
 * Sipariş anında kullanılır: ayarlar + kategori ağacı bir kez okunur, dönen fonksiyon
 * her ürünün geçerli oranını verir (ürün → kategori → üst kategori → genel).
 */
export async function loadVatResolver() {
  const [settings, { data: cats }] = await Promise.all([
    getTaxSettings(),
    createAdminClient().from("categories").select('id, "parentId", vat_rate'),
  ]);
  const map = new Map<string, CategoryVat>(
    (cats ?? []).map((c) => [c.id as string, { parentId: c.parentId as string | null, vat_rate: c.vat_rate }]),
  );
  return {
    settings,
    rateFor: (productRate: number | string | null | undefined, categoryId: string | null | undefined) =>
      resolveVatRate(productRate, categoryId, map, settings.defaultVatRate),
  };
}
