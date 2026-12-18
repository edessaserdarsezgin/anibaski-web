// Ödeme maliyeti — saf hesap. Kart: PayTR'ın gerçek kesintisi (durum sorgusu), yoksa ayardaki oranla tahmin.
// Kapıda ödeme: kargo firmasının tahsilat ücreti, ayardan (sabit + oran).

export type PaymentSettings = { cardFeeRate: number; codFeeFixed: number; codFeeRate: number };

export type CostInput = { paymentMethod: string | null; total: number; paymentFee: number | null };
/** estimated: tutar PayTR'dan değil ayardan hesaplandı. */
export type PaymentCost = { fee: number; estimated: boolean };

const r2 = (n: number) => Math.round(n * 100) / 100;

export function paymentCost(o: CostInput, s: PaymentSettings): PaymentCost {
  if (o.paymentMethod === "cod") return { fee: r2(s.codFeeFixed + (o.total * s.codFeeRate) / 100), estimated: true };
  if (o.paymentFee != null) return { fee: r2(o.paymentFee), estimated: false };
  return { fee: r2((o.total * s.cardFeeRate) / 100), estimated: true };
}

/**
 * İadede geri gelen komisyon. PayTR: "After a refund, the commission collected is returned to you"
 * (paytr.com/en/virtual-pos SSS). Kısmi iadede iade edilen tutar oranında döndüğü varsayılır.
 */
export function refundedFee(refundAmount: number, orderTotal: number, orderFee: number): number {
  if (!(orderTotal > 0) || !refundAmount) return 0;
  return r2((orderFee * Math.min(refundAmount, orderTotal)) / orderTotal);
}
