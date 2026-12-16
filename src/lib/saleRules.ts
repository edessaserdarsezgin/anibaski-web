// "Satış sayılır mı?" — Genel Bakış, raporlar ve üye istatistiklerinin TEK kuralı (saf modül).
export type SaleLike = { paymentMethod: string | null; paymentStatus: string | null; status?: string | null };

/**
 * Ciroya giren sipariş.
 * Kart: ödendiyse sayılır (iptal edilse de para alındı; iade "İadeler" kaleminde ayrıca düşülür).
 * Kapıda ödeme: iptal edilmediyse sayılır (iptal edilen kapıda siparişte para hiç alınmadı).
 * Ödemesi tamamlanmamış/başarısız kart siparişi hiçbir zaman sayılmaz.
 */
export function isCountedSale(o: SaleLike): boolean {
  if (o.paymentMethod === "cod") return o.status !== "CANCELLED";
  return o.paymentStatus === "paid";
}

/** Ürün adedi / çok satanlar: satış sayılan VE iptal edilmemiş (ürün gerçekten gönderildi/gönderilecek). */
export function isFulfilledSale(o: SaleLike): boolean {
  return isCountedSale(o) && o.status !== "CANCELLED";
}
