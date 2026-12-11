// /gizli-portre sayfa metinleri (test edilebilsin diye sayfadan ayrı).
import { GIZLI_PORTRE_SIZES, GIZLI_PORTRE_BASE_PRICE } from "@/lib/gizliPortre";

export const STEPS = [
  { t: "Stilini ve ölçünü seç", d: "Beğendiğin çiçek stilini ve kanvas ölçünü seç, fotoğrafını yükle, ödemeni yap." },
  { t: "Tasarımların gelsin", d: "Ödemenden sonra 2–3 saat içinde (mesai saatlerinde) bu stilde 10–12 farklı tasarım hazırlayıp WhatsApp'tan gönderiyoruz." },
  { t: "Birini seç", d: "Beğendiğini seç; hiçbirini beğenmezsen 1 kez ücretsiz yeniden tasarlarız." },
  { t: "Kapına gelsin", d: "Tasarımı onayladığında baskıya başlarız; kanvasın 2–3 iş gününde kargoya verilir." },
];

/** Ölçü fiyat tablosu — ürün seçeneklerinden türetilir (tek kaynak lib/gizliPortre.ts). */
export const PRICES: [string, string][] = GIZLI_PORTRE_SIZES.map((s) => [
  s.label,
  `${(GIZLI_PORTRE_BASE_PRICE + s.priceAddon).toLocaleString("tr-TR")} TL`,
]);

/** Koleksiyonda aktif ürün yoksa sayfa bugünkü WhatsApp akışında kalır. */
export function vitrinMode(productCount: number): "products" | "whatsapp" {
  return productCount > 0 ? "products" : "whatsapp";
}
