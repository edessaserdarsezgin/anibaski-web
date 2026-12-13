// AI/baskı kredisi kademeleri — TEK kaynak. Saf fonksiyonlar (istemci + sunucu ortak):
// sunucu kredi verirken, sepet çubuğu "X ₺ daha al, N kredi kazan" derken aynı hesabı kullanır.
//
// Kural: tutar < başlangıç → 0; başlangıçta 1 kredi, her `step` ₺'de +1, sipariş başına en fazla `max`.
// Örn. başlangıç 750, adım 250, tavan 10 → 750:1, 1000:2, 1250:3 … 3000:10.

export type CreditTierRule = { start: number; step: number; max: number };

export function orderCreditsFor(amount: number, r: CreditTierRule): number {
  if (!(r.start > 0) || !(r.step > 0) || !(r.max > 0) || !(amount >= r.start)) return 0;
  return Math.min(r.max, 1 + Math.floor((amount - r.start) / r.step));
}

/** Bir sonraki kademe: hangi tutarda kaç krediye çıkılır. Tavandaysa null. */
export function nextCreditTier(amount: number, r: CreditTierRule): { threshold: number; credits: number } | null {
  const now = orderCreditsFor(amount, r);
  if (!(r.start > 0) || !(r.step > 0) || !(r.max > 0) || now >= r.max) return null;
  if (now === 0) return { threshold: r.start, credits: 1 };
  return { threshold: r.start + now * r.step, credits: now + 1 };
}
