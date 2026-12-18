import { createAdminClient } from "@/lib/supabase/server";
import { isCountedSale, isFulfilledSale } from "@/lib/saleRules";
import { orderDesi, toDimensions, type ProductDimensionFields } from "@/lib/shipping/desi";
import { orderVat, refundVat } from "@/lib/vat";
import { paymentCost, refundedFee, shippingCost, type PaymentSettings } from "@/lib/paymentCost";

export type ReportRange = { fromIso: string; toIso: string; fromDate: string; toDate: string };

function istanbulDay(at: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

/** YYYY-MM-DD from/to → İstanbul ISO sınırları. Geçersizse son 30 gün. from>to ise swap. */
export function parseRange(from?: string, to?: string): ReportRange {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  let fromDate = from && re.test(from) ? from : "";
  let toDate = to && re.test(to) ? to : "";
  if (!toDate) toDate = istanbulDay(new Date());
  if (!fromDate) {
    const d = new Date(); d.setDate(d.getDate() - 30);
    fromDate = istanbulDay(d);
  }
  if (fromDate > toDate) { const t = fromDate; fromDate = toDate; toDate = t; }
  return {
    fromDate, toDate,
    fromIso: new Date(`${fromDate}T00:00:00+03:00`).toISOString(),
    toIso: new Date(`${toDate}T23:59:59.999+03:00`).toISOString(),
  };
}

const num = (v: number | string | null | undefined) => Number(v ?? 0);

export type ReportOrder = {
  id: string; createdAt: string; status: string; total: number;
  paymentMethod: string | null; paymentStatus: string | null; customerName: string;
  /** KDV hariç tutar ve KDV (satır oranları sipariş anında kopyalanmıştır). */
  net: number; vat: number; vatByRate: { rate: number; net: number; vat: number }[];
  /** PayTR'ın gerçek kesintisi (kart); null = henüz çekilmedi / kapıda ödeme. */
  paymentFee: number | null;
  /** Kargo desisi: elle girilen, yoksa ürün ölçülerinden. null = hiç ölçü yok. desiComplete: tüm kalemlerin ölçüsü biliniyor. */
  desi: number | null; desiComplete: boolean;
};
export type ReportItem = { name: string; quantity: number; unitPrice: number; status: string };
/** Başarılı iade — tarihi, paranın geri gittiği gün (sipariş günü değil). */
export type ReportRefund = { id: string; orderId: string; at: string; amount: number; reason: string; customerName: string; authCode: string | null; refNum: string | null; vat: number;
  /** İade edilen siparişin tutarı ve PayTR kesintisi (iadede geri gelen komisyon için). */
  orderTotal: number; orderFee: number | null };
export type ReportData = { orders: ReportOrder[]; items: ReportItem[]; refunds: ReportRefund[] };

/** Siparişin KDV hesabı için gereken alanlar (orders + order_items). */
const VAT_FIELDS = `"shippingFee", "codFee", discount_amount, fee_vat_rate, vat_items:order_items(quantity, "unitPrice", vat_rate)`;
type RawVat = {
  shippingFee: number | string | null; codFee: number | string | null; discount_amount: number | string | null;
  fee_vat_rate: number | string | null; vat_items: { quantity: number; unitPrice: number | string; vat_rate: number | string | null }[] | null;
};
// Oran boşsa (olmamalı: kolon varsayılanı 20) yasal genel oran
const rateOf = (v: number | string | null) => (v == null ? 20 : Number(v));
function vatOfRow(o: RawVat) {
  return orderVat({
    items: (o.vat_items ?? []).map((it) => ({ label: "", unitPrice: num(it.unitPrice), quantity: it.quantity, rate: rateOf(it.vat_rate) })),
    discount: num(o.discount_amount), shippingFee: num(o.shippingFee), codFee: num(o.codFee), feeRate: rateOf(o.fee_vat_rate),
  });
}

type RawRefund = {
  id: string; order_id: string; resolved_at: string; amount: number | string; reason: string; paytr_auth_code: string | null; paytr_ref_num: string | null;
  order: (RawVat & { total: number | string; payment_fee: number | string | null; address: { fullName: string | null } | null; buyer: { fullName: string | null; email: string | null } | null }) | null;
};

/** Aralıkta başarıyla sonuçlanan iadeler (raporlar + genel bakış ortak kaynağı). */
export async function fetchRefunds(fromIso: string | null, toIso?: string): Promise<ReportRefund[]> {
  const db = createAdminClient();
  let q = db.from("order_refunds")
    .select(`id, order_id, resolved_at, amount, reason, paytr_auth_code, paytr_ref_num, order:orders!inner(total, payment_fee, ${VAT_FIELDS}, address:addresses!orders_addressId_fkey(fullName), buyer:profiles!orders_userId_fkey(fullName, email))`)
    .eq("status", "success")
    .order("resolved_at", { ascending: false });
  if (fromIso) q = q.gte("resolved_at", fromIso);
  if (toIso) q = q.lte("resolved_at", toIso);
  const { data } = await q;
  return ((data ?? []) as unknown as RawRefund[]).map((r) => ({
    id: r.id, orderId: r.order_id, at: r.resolved_at, amount: num(r.amount), reason: r.reason,
    authCode: r.paytr_auth_code, refNum: r.paytr_ref_num,
    customerName: r.order?.address?.fullName || r.order?.buyer?.fullName || r.order?.buyer?.email || "—",
    vat: r.order ? refundVat(num(r.amount), vatOfRow(r.order)) : 0,
    orderTotal: num(r.order?.total), orderFee: r.order?.payment_fee == null ? null : num(r.order.payment_fee),
  }));
}

const CANCELLED = new Set(["CANCELLED", "CANCEL_REQUESTED"]);

type RawOrder = RawVat & {
  payment_fee: number | string | null;
  manual_desi: number | string | null;
  desi_items: { quantity: number; product: ProductDimensionFields | null }[] | null;
  id: string; createdAt: string; status: string; total: number | string;
  paymentMethod: string | null; paymentStatus: string | null;
  address: { fullName: string | null } | null;
  buyer: { fullName: string | null; email: string | null } | null;
};
type RawItem = { quantity: number; unitPrice: number | string; product: { name: string } | null; order: { status: string; paymentMethod: string | null; paymentStatus: string | null } | null };

export async function fetchReportData(r: ReportRange): Promise<ReportData> {
  const db = createAdminClient();
  const [{ data: ordersRaw }, { data: itemsRaw }, refunds] = await Promise.all([
    db.from("orders")
      .select(`id, status, total, "createdAt", "paymentMethod", "paymentStatus", payment_fee, manual_desi, desi_items:order_items(quantity, product:products(length_cm, width_cm, height_cm, weight_kg)), ${VAT_FIELDS}, address:addresses!orders_addressId_fkey(fullName), buyer:profiles!orders_userId_fkey(fullName, email)`)
      .eq("type", "sale").gte("createdAt", r.fromIso).lte("createdAt", r.toIso)
      .order("createdAt", { ascending: false }),
    db.from("order_items")
      .select(`quantity, "unitPrice", product:products(name), order:orders!inner(status, type, "createdAt", "paymentMethod", "paymentStatus")`)
      .eq("order.type", "sale").gte("order.createdAt", r.fromIso).lte("order.createdAt", r.toIso),
    fetchRefunds(r.fromIso, r.toIso),
  ]);
  // Ödemesi tamamlanmamış/başarısız kart siparişi rapora hiç girmez (admin sipariş listesinde de gizli)
  const real = (o: { paymentMethod: string | null; paymentStatus: string | null }) => o.paymentMethod === "cod" || o.paymentStatus === "paid";
  const orders: ReportOrder[] = ((ordersRaw ?? []) as unknown as RawOrder[]).filter(real).map((o) => {
    const v = vatOfRow(o);
    const d = orderDesi((o.desi_items ?? []).map((it) => ({ dimensions: it.product ? toDimensions(it.product) : null, quantity: it.quantity })));
    const manual = o.manual_desi != null ? num(o.manual_desi) : null;
    return {
      id: o.id, createdAt: o.createdAt, status: o.status, total: num(o.total),
      paymentMethod: o.paymentMethod, paymentStatus: o.paymentStatus,
      customerName: o.address?.fullName || o.buyer?.fullName || o.buyer?.email || "—",
      net: v.net, vat: v.vat, vatByRate: v.byRate,
      paymentFee: o.payment_fee == null ? null : num(o.payment_fee),
      desi: manual ?? (d.desi > 0 ? d.desi : null),
      desiComplete: manual != null || (d.desi > 0 && d.missingCount === 0),
    };
  });
  const items: ReportItem[] = ((itemsRaw ?? []) as unknown as RawItem[]).filter((it) => it.order && real(it.order)).map((it) => ({
    name: it.product?.name ?? "—", quantity: it.quantity, unitPrice: num(it.unitPrice),
    status: it.order?.status ?? "",
  }));
  return { orders, items, refunds };
}

export function summarize(orders: ReportOrder[], refunds: ReportRefund[] = []) {
  const paid = orders.filter(isCountedSale);
  const revenue = paid.reduce((s, o) => s + o.total, 0);
  const count = paid.length;
  const refundTotal = refunds.reduce((s, r) => s + r.amount, 0);
  return {
    revenue, count, avg: count ? revenue / count : 0,
    cancelledCount: orders.filter((o) => CANCELLED.has(o.status)).length,
    refundTotal, refundCount: refunds.length,
    net: Math.round((revenue - refundTotal) * 100) / 100,
  };
}

export function byStatus(orders: ReportOrder[]) {
  const m = new Map<string, number>();
  for (const o of orders) m.set(o.status, (m.get(o.status) ?? 0) + 1);
  return [...m.entries()].map(([status, count]) => ({ status, count })).sort((a, b) => b.count - a.count);
}

export function byPayment(orders: ReportOrder[]) {
  const paid = orders.filter(isCountedSale);
  const m = new Map<string, { count: number; revenue: number }>();
  for (const o of paid) {
    const method = o.paymentMethod === "cod" ? "Kapıda Ödeme" : "PayTR (Kart)";
    const e = m.get(method) ?? { count: 0, revenue: 0 };
    e.count += 1; e.revenue += o.total; m.set(method, e);
  }
  return [...m.entries()].map(([method, v]) => ({ method, ...v }));
}

export function byProduct(items: ReportItem[]) {
  const m = new Map<string, { name: string; quantity: number; revenue: number; cancelledQty: number }>();
  for (const it of items) {
    const e = m.get(it.name) ?? { name: it.name, quantity: 0, revenue: 0, cancelledQty: 0 };
    if (CANCELLED.has(it.status)) e.cancelledQty += it.quantity;
    else { e.quantity += it.quantity; e.revenue += it.quantity * it.unitPrice; }
    m.set(it.name, e);
  }
  return [...m.values()].sort((a, b) => b.revenue - a.revenue);
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export type VatMonth = { month: string; gross: number; net: number; vat: number; refund: number; refundVat: number; netVat: number };
export type VatSummary = Omit<VatMonth, "month"> & { byRate: { rate: number; net: number; vat: number }[]; months: VatMonth[] };

/**
 * KDV özeti: ciroya giren siparişlerin KDV'si (sipariş günü) − iadelerin KDV'si (iade günü).
 * Ay İstanbul saatine göre. Beyan için muhasebeciye referanstır; resmi rakam kesilen faturalardır.
 */
export function vatSummary(orders: ReportOrder[], refunds: ReportRefund[] = []): VatSummary {
  const months = new Map<string, VatMonth>();
  const month = (iso: string) => {
    const k = istanbulDay(new Date(iso)).slice(0, 7);
    let m = months.get(k);
    if (!m) { m = { month: k, gross: 0, net: 0, vat: 0, refund: 0, refundVat: 0, netVat: 0 }; months.set(k, m); }
    return m;
  };
  const rates = new Map<number, { rate: number; net: number; vat: number }>();
  for (const o of orders.filter(isCountedSale)) {
    const m = month(o.createdAt);
    m.gross = r2(m.gross + o.total); m.net = r2(m.net + o.net); m.vat = r2(m.vat + o.vat);
    for (const b of o.vatByRate) {
      const e = rates.get(b.rate) ?? { rate: b.rate, net: 0, vat: 0 };
      e.net = r2(e.net + b.net); e.vat = r2(e.vat + b.vat); rates.set(b.rate, e);
    }
  }
  for (const r of refunds) {
    const m = month(r.at);
    m.refund = r2(m.refund + r.amount); m.refundVat = r2(m.refundVat + r.vat);
  }
  const list = [...months.values()].map((m) => ({ ...m, netVat: r2(m.vat - m.refundVat) })).sort((a, b) => b.month.localeCompare(a.month));
  const sum = (k: keyof Omit<VatMonth, "month">) => r2(list.reduce((s, m) => s + m[k], 0));
  return {
    gross: sum("gross"), net: sum("net"), vat: sum("vat"), refund: sum("refund"), refundVat: sum("refundVat"), netVat: sum("netVat"),
    byRate: [...rates.values()].sort((a, b) => b.rate - a.rate), months: list,
  };
}

export type PaymentSummary = {
  gross: number; refunds: number;
  cardFee: number; cardFeeEstimated: number; cardCount: number;
  /** İadede PayTR'ın geri verdiği komisyon. */
  feeReturned: number;
  codFee: number; codCount: number;
  /** Taşıyıcıya ödenen kargo (gönderilen = iptal edilmemiş siparişler). Estimated: desisi eksik/bilinmeyen siparişler. */
  shipping: number; shippingCount: number; shippingEstimatedCount: number;
  received: number;
};

/**
 * Elinize geçen = brüt satış − iadeler − ödeme maliyeti (kart komisyonu + kapıda tahsilat ücreti)
 * + iadede geri gelen komisyon (PayTR iadede komisyonu iade eder; kısmide orantılı varsayılır)
 * − taşıyıcıya ödenen kargo (desiye göre tarifeden; desisi bilinmeyen sipariş en düşük kademeyle, tahmini).
 */
export function paymentSummary(orders: ReportOrder[], refunds: ReportRefund[], s: PaymentSettings): PaymentSummary {
  let gross = 0, cardFee = 0, cardFeeEstimated = 0, cardCount = 0, codFee = 0, codCount = 0;
  for (const o of orders.filter(isCountedSale)) {
    gross += o.total;
    const c = paymentCost(o, s);
    if (o.paymentMethod === "cod") { codFee += c.fee; codCount++; }
    else { cardFee += c.fee; cardCount++; if (c.estimated) cardFeeEstimated += c.fee; }
  }
  let shipping = 0, shippingCount = 0, shippingEstimatedCount = 0;
  if (s.shippingCostTiers.length) {
    for (const o of orders.filter(isFulfilledSale)) {
      const c = shippingCost(o.desi ?? 0, s.shippingCostTiers);
      if (c == null) continue;
      shipping += c; shippingCount++;
      if (!o.desiComplete) shippingEstimatedCount++;
    }
  }
  const refundTotal = refunds.reduce((t, r) => t + r.amount, 0);
  // İade yalnız kart siparişinde olur; kesinti çekilmemişse ayardaki oranla tahmin
  const feeReturned = refunds.reduce((t, r) =>
    t + refundedFee(r.amount, r.orderTotal, paymentCost({ paymentMethod: "credit_card", total: r.orderTotal, paymentFee: r.orderFee }, s).fee), 0);
  return {
    gross: r2(gross), refunds: r2(refundTotal),
    cardFee: r2(cardFee), cardFeeEstimated: r2(cardFeeEstimated), cardCount,
    feeReturned: r2(feeReturned),
    codFee: r2(codFee), codCount,
    shipping: r2(shipping), shippingCount, shippingEstimatedCount,
    received: r2(gross - refundTotal - cardFee + feeReturned - codFee - shipping),
  };
}
