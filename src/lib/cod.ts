// src/lib/cod.ts — kapıda ödeme sunulur mu? TEK kural kaynağı. SAF.
//
// Sipariş API'si (zorlayıcı) ve ödeme sayfası (bilgilendirici) aynı fonksiyonu kullanır;
// istemci kuralı atlasa bile sunucu reddeder.

export type CodProduct = { name: string; cod_allowed: boolean | null };

export type CodAvailability =
  | { available: true }
  | { available: false; reason: string; blockedProducts: string[] };

/**
 * @param codEnabled  shipping_settings.cod_enabled — genel anahtar
 * @param products    sepetteki ürünler (tekrarlı olabilir)
 */
export function codAvailability(codEnabled: boolean, products: CodProduct[]): CodAvailability {
  if (!codEnabled) {
    return { available: false, reason: "Kapıda ödeme şu an kullanılamıyor.", blockedProducts: [] };
  }
  // null = kolon öncesi kayıt → izinli (varsayılan true ile aynı)
  const blocked = [...new Set(products.filter(p => p.cod_allowed === false).map(p => p.name))];
  if (blocked.length > 0) {
    return {
      available: false,
      reason: `Kişiye özel üretilen ${blocked.length > 1 ? "ürünlerde" : "üründe"} kapıda ödeme yapılamaz: ${blocked.join(", ")}`,
      blockedProducts: blocked,
    };
  }
  return { available: true };
}
