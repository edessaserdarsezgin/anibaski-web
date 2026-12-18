// Ödeme maliyeti — saf hesap. Kart: PayTR'ın gerçek kesintisi (durum sorgusu), yoksa ayardaki oranla tahmin.
// Kapıda ödeme: kargo firmasının tahsilat ücreti, ayardaki kademelerden (tahsil edilen tutara göre).

/** Tutar <= upTo olan ilk kademe uygulanır; upTo null = üst sınırsız. Ücret = sabit + tutarın %'si. */
export type CodFeeTier = { upTo: number | null; fixed: number; rate: number };
/**
 * Taşıyıcıya ödenen kargo ücreti: desi <= upTo olan ilk kademe; upTo null = üst sınırsız.
 * Ücret = sabit + önceki kademenin üst sınırını aşan her desi × perDesi (ilave desi ücreti).
 */
export type ShippingCostTier = { upTo: number | null; fixed: number; perDesi: number };
export type PaymentSettings = { cardFeeRate: number; codFeeTiers: CodFeeTier[]; shippingCostTiers: ShippingCostTier[] };

export type CostInput = { paymentMethod: string | null; total: number; paymentFee: number | null };
/** estimated: tutar PayTR'dan değil ayardan hesaplandı. */
export type PaymentCost = { fee: number; estimated: boolean };

const r2 = (n: number) => Math.round(n * 100) / 100;

export function paymentCost(o: CostInput, s: PaymentSettings): PaymentCost {
  if (o.paymentMethod === "cod") return { fee: codFee(o.total, s.codFeeTiers), estimated: true };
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

/** Kapıda tahsilat ücreti. Kademe yoksa ya da tutar hiçbir kademeye girmiyorsa 0. */
export function codFee(total: number, tiers: CodFeeTier[]): number {
  const t = [...tiers].sort(byUpTo).find((x) => x.upTo == null || total <= x.upTo);
  return t ? r2(t.fixed + (total * t.rate) / 100) : 0;
}

/** Admin girişini doğrular: sayılar ≥ 0, oran ≤ 100, en çok bir sınırsız kademe. Geçersizse null. */
export function normalizeTiers(raw: unknown): CodFeeTier[] | null {
  if (!Array.isArray(raw) || raw.length > 20) return null;
  const n = (v: unknown) => (v === "" || v == null ? null : Number(String(v).replace(",", ".")));
  const out: CodFeeTier[] = [];
  for (const r of raw as Record<string, unknown>[]) {
    const upTo = n(r?.upTo), fixed = n(r?.fixed) ?? 0, rate = n(r?.rate) ?? 0;
    if ((upTo != null && !(upTo > 0)) || !(fixed >= 0) || !(rate >= 0 && rate <= 100)) return null;
    if (![upTo ?? 0, fixed, rate].every(Number.isFinite)) return null;
    out.push({ upTo: upTo == null ? null : r2(upTo), fixed: r2(fixed), rate: r2(rate) });
  }
  if (out.filter((t) => t.upTo == null).length > 1) return null;
  if (new Set(out.map((t) => t.upTo)).size !== out.length) return null;
  return out.sort((a, b) => (a.upTo ?? Infinity) - (b.upTo ?? Infinity));
}

const byUpTo = <T extends { upTo: number | null }>(a: T, b: T) => (a.upTo ?? Infinity) - (b.upTo ?? Infinity);

/** Desiye göre kargo maliyeti. Tarife yoksa ya da desi hiçbir kademeye girmiyorsa null. */
export function shippingCost(desi: number, tiers: ShippingCostTier[]): number | null {
  const sorted = [...tiers].sort(byUpTo);
  const i = sorted.findIndex((t) => t.upTo == null || desi <= t.upTo);
  if (i < 0) return null;
  const t = sorted[i];
  const from = i > 0 ? (sorted[i - 1].upTo ?? 0) : 0;
  return r2(t.fixed + Math.max(0, Math.ceil(desi - from - 1e-9)) * t.perDesi);
}

/** Kargo tarifesi girişini doğrular (normalizeTiers ile aynı kurallar). */
export function normalizeShippingTiers(raw: unknown): ShippingCostTier[] | null {
  const asCod = normalizeTiers(Array.isArray(raw) ? raw.map((r) => ({ upTo: r?.upTo, fixed: r?.fixed, rate: 0 })) : raw);
  if (!asCod || !Array.isArray(raw)) return null;
  const per = new Map<number | null, number>();
  for (const r of raw as Record<string, unknown>[]) {
    const up = r?.upTo === "" || r?.upTo == null ? null : Math.round(Number(String(r.upTo).replace(",", ".")) * 100) / 100;
    const p = r?.perDesi === "" || r?.perDesi == null ? 0 : Number(String(r.perDesi).replace(",", "."));
    if (!(p >= 0) || !Number.isFinite(p)) return null;
    per.set(up, r2(p));
  }
  return asCod.map((t) => ({ upTo: t.upTo, fixed: t.fixed, perDesi: per.get(t.upTo) ?? 0 }));
}
