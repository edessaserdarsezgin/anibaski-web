// src/lib/variants.ts — ürün seçenekleri yardımcıları.

type VariantItem = { id: string; label: string; value: string; priceAddon: number };

/**
 * Ürün sayfasında başlangıç seçimi: her grubun ilk seçeneği. Seçimsiz sepete ekleme
 * "hangi ölçü?" belirsizliği yaratıyordu (fiyatı ölçüye bağlı ürünlerde ödeme de eksik kalırdı).
 */
export function defaultVariantSelections(
  groups: { type: string; items: VariantItem[] }[],
): Record<string, VariantItem> {
  return Object.fromEntries(groups.filter((g) => g.items.length > 0).map((g) => [g.type, g.items[0]]));
}
