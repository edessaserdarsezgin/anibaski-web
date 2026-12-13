// Kredi baskı kuralları — tek kaynak (sepet, sipariş, fiyat API'si aynı kuralı kullanır).
// 1 kredi = bir 10x15 baskı. Kalem fiyatı 0 ₺ (ücretsiz kargo eşiğine ve kredi kazanımına sayılmaz),
// her fotoğraf 1 kredi, yalnız ücretli bir ürünle aynı siparişte gönderilir.
export const CREDIT_PRINT_PRODUCT_ID = "kredi-baski-10x15";

export function isCreditPrint(productId: string): boolean {
  return productId === CREDIT_PRINT_PRODUCT_ID;
}

type LineLike = { productId: string; unitPrice: number; quantity: number; uploadedImages?: string[] | null };

/** Sepetteki kredi baskıları için gereken kredi: her fotoğraf 1 kredi. */
export function creditsNeededFor(items: LineLike[]): number {
  return items
    .filter((it) => isCreditPrint(it.productId))
    .reduce((sum, it) => sum + (it.uploadedImages?.length ?? 0), 0);
}

/** Sepet kuralı: kredi baskı varsa ücretli bir ürün de olmalı ve bakiye yetmeli. Sorun yoksa null. */
export function creditPrintProblem(items: LineLike[], balance: number): string | null {
  const needed = creditsNeededFor(items);
  const hasCreditLine = items.some((it) => isCreditPrint(it.productId));
  if (!hasCreditLine) return null;
  if (needed <= 0) return "Kredi baskısı için fotoğraf yükle.";
  const hasPaid = items.some((it) => !isCreditPrint(it.productId) && it.unitPrice > 0 && it.quantity > 0);
  if (!hasPaid) return "Kredi baskıları ücretli bir siparişle birlikte gönderilir. Sepetine bir ürün ekle.";
  if (needed > balance) return `Kredi baskısı için ${needed} kredi gerekiyor, ${balance} kredin var.`;
  return null;
}

export const CREDIT_PRINT_NAME = "10x15 Kredi Baskı";
const CREDIT_PRINT_IMAGE =
  "https://dsxlrkkkyvltdapoizks.supabase.co/storage/v1/object/public/products/1780124170421.jpg";

/** Fotoğraf yükleme sayfasına giden kredi baskı kalemi (sessionStorage "pendingPhotoUpload"). */
export function creditPrintPendingItem(photoCount: number) {
  return {
    productId: CREDIT_PRINT_PRODUCT_ID,
    productName: CREDIT_PRINT_NAME,
    productImage: CREDIT_PRINT_IMAGE,
    basePrice: 0,
    variantSelections: {},
    quantity: 1,
    unitPrice: 0,
    photoCount: Math.max(1, Math.floor(photoCount)),
  };
}
