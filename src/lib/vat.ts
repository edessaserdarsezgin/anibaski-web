// KDV — saf hesaplar (DB'siz, istemci ve sunucuda kullanılabilir).
//
// Site fiyatları KDV DAHİL. KDV hariç tutar = dahil / (1 + oran/100).
// Oran çözümü: ürün → kategori → üst kategoriler → genel oran. Sipariş anında oran satıra
// kopyalanır (order_items.vat_rate, orders.fee_vat_rate) → oran sonradan değişse de eski
// siparişlerin dökümü bozulmaz.

/** Türkiye'de kullanılan KDV oranları (admin seçim listesi). */
export const VAT_RATE_OPTIONS = [0, 1, 10, 20] as const;

const round2 = (n: number) => Math.round(n * 100) / 100;

/** KDV dahil tutarın içindeki KDV. */
export function vatOfGross(gross: number, rate: number): number {
  if (!(rate > 0) || !gross) return 0;
  return round2((gross * rate) / (100 + rate));
}

/** Admin girişi: "" / null → null (üstten al); 0–100 arası en çok 2 ondalık → sayı; değilse undefined. */
export function parseVatRate(raw: unknown): number | null | undefined {
  if (raw === null || raw === undefined || (typeof raw === "string" && raw.trim() === "")) return null;
  const n = typeof raw === "number" ? raw : Number(String(raw).trim().replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || n > 100) return undefined;
  if (Math.abs(n * 100 - Math.round(n * 100)) > 1e-6) return undefined;
  return round2(n);
}

export type CategoryVat = { parentId: string | null; vat_rate: number | string | null };

/** Ürünün geçerli oranı: ürün → kategori → üst kategoriler → genel. */
export function resolveVatRate(
  productRate: number | string | null | undefined,
  categoryId: string | null | undefined,
  categories: Map<string, CategoryVat>,
  defaultRate: number,
): number {
  if (productRate != null) return Number(productRate);
  let id = categoryId ?? null;
  for (let guard = 0; id && guard < 20; guard++) {
    const c = categories.get(id);
    if (!c) break;
    if (c.vat_rate != null) return Number(c.vat_rate);
    id = c.parentId;
  }
  return defaultRate;
}

export type VatLine = { label: string; quantity: number; gross: number; rate: number; net: number; vat: number };
export type OrderVat = {
  lines: VatLine[];
  /** Oran başına toplam (faturadaki KDV dökümü). */
  byRate: { rate: number; net: number; vat: number }[];
  gross: number;
  net: number;
  vat: number;
};

export type OrderVatInput = {
  items: { label: string; unitPrice: number; quantity: number; rate: number }[];
  /** Kupon / sepet indirimi — yalnız ürünlere; tutar oranında dağıtılır. */
  discount: number;
  shippingFee: number;
  codFee: number;
  feeRate: number;
};

/**
 * Siparişin KDV dökümü. İndirim ürün satırlarına brüt tutar oranında dağıtılır (kuruş farkı
 * son satıra). Kargo ve kapıda ödeme bedeli ayrı satır, ayrı oran.
 */
export function orderVat(input: OrderVatInput): OrderVat {
  const items = input.items.map((it) => ({ ...it, gross: round2(it.unitPrice * it.quantity) }));
  const itemsGross = round2(items.reduce((s, it) => s + it.gross, 0));
  const discount = Math.min(Math.max(0, input.discount || 0), itemsGross);

  const lines: VatLine[] = [];
  let given = 0;
  const priced = items.filter((it) => it.gross > 0);
  priced.forEach((it, i) => {
    const share = i === priced.length - 1 ? round2(discount - given) : round2((discount * it.gross) / itemsGross);
    given = round2(given + share);
    const gross = round2(it.gross - share);
    const vat = vatOfGross(gross, it.rate);
    lines.push({ label: it.label, quantity: it.quantity, gross, rate: it.rate, net: round2(gross - vat), vat });
  });

  for (const [label, amount] of [["Kargo", input.shippingFee], ["Kapıda ödeme bedeli", input.codFee]] as const) {
    if (amount > 0) {
      const vat = vatOfGross(amount, input.feeRate);
      lines.push({ label, quantity: 1, gross: round2(amount), rate: input.feeRate, net: round2(amount - vat), vat });
    }
  }

  const rates = new Map<number, { rate: number; net: number; vat: number }>();
  for (const l of lines) {
    const e = rates.get(l.rate) ?? { rate: l.rate, net: 0, vat: 0 };
    e.net = round2(e.net + l.net); e.vat = round2(e.vat + l.vat);
    rates.set(l.rate, e);
  }
  const sum = (k: "gross" | "net" | "vat") => round2(lines.reduce((s, l) => s + l[k], 0));
  return { lines, byRate: [...rates.values()].sort((a, b) => b.rate - a.rate), gross: sum("gross"), net: sum("net"), vat: sum("vat") };
}

/** İadenin içindeki KDV: siparişin KDV/brüt oranıyla orantılı. */
export function refundVat(refundAmount: number, order: { gross: number; vat: number }): number {
  if (!order.gross || !refundAmount) return 0;
  return round2((refundAmount * order.vat) / order.gross);
}
