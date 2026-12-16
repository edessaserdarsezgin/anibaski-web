// Admin istatistik veri katmanı — dönem yardımcıları, veri çekme, saf aggregator'lar.
// Tüm DB erişimi createAdminClient ile. Aggregator'lar saf (DB'siz test edilebilir).
import { createAdminClient } from "@/lib/supabase/server";
import { fetchRefunds } from "@/lib/reports";
import { COMPLETED_ORDER_FILTER } from "@/lib/adminWork";
import { isCancelledOrder, isCountedSale, isFulfilledSale, isRealOrder, type SaleLike } from "@/lib/saleRules";

export type Donem = "gun" | "hafta" | "ay" | "tum";

export function parseDonem(raw: string | undefined): Donem {
  return raw === "gun" || raw === "hafta" || raw === "tum" ? raw : "ay";
}

/** Bir anın Türkiye saatindeki takvim günü (YYYY-MM-DD). TR kalıcı UTC+3, yaz saati yok. */
function istanbulDay(at: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date(at));
}

/** gun → bugün 00:00 (TR saati); hafta → son 7 gün; ay → son 30 gün; tum → null */
export function donemToFromIso(donem: Donem): string | null {
  if (donem === "tum") return null;
  if (donem === "gun") {
    // "Bugün" TR saatine göre 00:00'da başlar (setHours sunucu yerelini kullanır → UTC'de 03:00 TR'ye kayardı).
    return new Date(`${istanbulDay(new Date())}T00:00:00+03:00`).toISOString();
  }
  const d = new Date();
  d.setDate(d.getDate() - (donem === "hafta" ? 7 : 30));
  return d.toISOString();
}

const num = (v: number | string | null | undefined) => Number(v ?? 0);

type OrderRow = {
  total: number | string;
  discountCode: string | null;
  discountAmount: number | string | null;
  source: string | null;
  paymentMethod: string | null;
  paymentStatus: string | null;
  status: string | null;
};
type JobRow = { tool: string | null; status: string };
type GrantRow = { amount: number | string; source: string };

export type StatsData = {
  orders: OrderRow[];     // yalnız satış sayılanlar (isCountedSale)
  cancellations: Cancellations;
  refunds: { total: number; count: number };
  jobs: JobRow[];
  grants: GrantRow[];
};

export async function fetchAdminStats(fromIso: string | null): Promise<StatsData> {
  const db = createAdminClient();
  // type='reprint' = ücretsiz iş tekrarı → ciroya dahil edilmez (yalnız satış)
  let ordersQ = db.from("orders").select(`total, discountCode:discount_code, discountAmount:discount_amount, source, "paymentMethod", "paymentStatus", status, "createdAt"`).neq("type", "reprint");
  let jobsQ = db.from("studio_jobs").select(`tool, status, "createdAt"`);
  let grantsQ = db.from("studio_credit_grants").select(`amount, source, "createdAt"`);
  if (fromIso) {
    ordersQ = ordersQ.gte("createdAt", fromIso);
    jobsQ = jobsQ.gte("createdAt", fromIso);
    grantsQ = grantsQ.gte("createdAt", fromIso);
  }
  const [{ data: ordersRaw }, { data: jobs }, { data: grants }, refunds] = await Promise.all([
    ordersQ,
    jobsQ,
    grantsQ,
    fetchRefunds(fromIso),
  ]);
  const raw = (ordersRaw ?? []) as OrderRow[];
  return {
    orders: raw.filter(isCountedSale),
    cancellations: aggregateCancellations(raw),
    refunds: { total: refunds.reduce((s, r) => s + r.amount, 0), count: refunds.length },
    jobs: (jobs ?? []) as JobRow[],
    grants: (grants ?? []) as GrantRow[],
  };
}

/** İndirim kullanımı: kodlu indirimler kod başına; kodsuz sepet indirimleri tek satırda (code: null). */
export function aggregateCoupons(orders: OrderRow[]) {
  const map = new Map<string | null, { code: string | null; count: number; discount: number }>();
  for (const o of orders) {
    if (num(o.discountAmount) <= 0) continue;
    const key = o.discountCode || null;
    const e = map.get(key) ?? { code: key, count: 0, discount: 0 };
    e.count += 1;
    e.discount += num(o.discountAmount);
    map.set(key, e);
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

export function aggregateDiscount(orders: OrderRow[]) {
  // Kodlu ya da kodsuz (sepet eşikli) — siparişe düşülen her indirim
  const discounted = orders.filter((o) => num(o.discountAmount) > 0);
  const totalDiscount = discounted.reduce((s, o) => s + num(o.discountAmount), 0);
  const revenue = orders.reduce((s, o) => s + num(o.total), 0);
  return {
    totalDiscount,
    discountedCount: discounted.length,
    totalOrders: orders.length,
    discountedRatio: orders.length ? discounted.length / orders.length : 0,
    revenueRatio: revenue ? totalDiscount / revenue : 0,
  };
}

export function aggregateSource(orders: OrderRow[]) {
  const build = (src: string) => {
    const arr = orders.filter((o) => o.source === src);
    const total = arr.reduce((s, o) => s + num(o.total), 0);
    return { count: arr.length, avgBasket: arr.length ? total / arr.length : 0 };
  };
  return { guided: build("guided"), direct: build("direct") };
}

export type Cancellations = { count: number; total: number; rate: number };

/** Dönemde iptal edilen gerçek siparişler: adet, tutar ve gerçek siparişlere oranı. */
export function aggregateCancellations(orders: (SaleLike & { total: number | string })[]): Cancellations {
  const real = orders.filter(isRealOrder);
  const cancelled = real.filter(isCancelledOrder);
  return {
    count: cancelled.length,
    total: cancelled.reduce((s, o) => s + num(o.total), 0),
    rate: real.length ? cancelled.length / real.length : 0,
  };
}

export function aggregateAi(jobs: JobRow[], grants: GrantRow[]) {
  const total = jobs.length;
  const success = jobs.filter((j) => j.status === "success").length;
  const error = jobs.filter((j) => j.status === "error").length;
  const toolMap = new Map<string, number>();
  for (const j of jobs) {
    const t = j.tool ?? "—";
    toolMap.set(t, (toolMap.get(t) ?? 0) + 1);
  }
  const grantMap = new Map<string, number>();
  for (const g of grants) grantMap.set(g.source, (grantMap.get(g.source) ?? 0) + num(g.amount));
  return {
    total,
    success,
    error,
    successRatio: total ? success / total : 0,
    byTool: [...toolMap.entries()].map(([tool, count]) => ({ tool, count })).sort((a, b) => b.count - a.count),
    grantsBySource: [...grantMap.entries()].map(([source, amount]) => ({ source, amount })),
    grantedTotal: [...grantMap.values()].reduce((s, n) => s + n, 0),
  };
}

// ─── Dashboard (Genel Bakış) ───────────────────────────────────────────

// Seçili dönemin bir öncesinin başlangıcı (KPI delta karşılaştırması için).
// Pencere: güncel = [fromIso, now], önceki = [prevFromIso, fromIso).
export function donemToPrevIso(donem: Donem, fromIso: string | null): string | null {
  if (!fromIso) return null; // tüm zamanlar → karşılaştırma yok
  const from = new Date(fromIso);
  const days = donem === "gun" ? 1 : donem === "hafta" ? 7 : 30;
  from.setDate(from.getDate() - days);
  return from.toISOString();
}

type DashOrder = { total: number | string; createdAt: string; paymentMethod: string | null; paymentStatus: string | null; status: string | null; userId?: string | null };
type TopItem = { quantity: number; unitPrice: number | string; product: { name: string } | null; order: { status: string | null; paymentMethod: string | null; paymentStatus: string | null } | null };
type JobRowFull = { status: string; userId: string | null; tool: string | null };
export type DashPromotion = { id: string; name: string; code: string | null; ends_at: string | null; used_count: number | null; max_uses: number | null };

export type QueueOrder = {
  id: string; status: string; total: number | string; createdAt: string;
  buyerName: string | null; city: string | null; itemCount: number;
};

export type DashboardData = {
  current: DashOrder[];
  previous: DashOrder[];
  queue: QueueOrder[];
  series30: { day: string; total: number; count: number }[];
  topProducts: { name: string; quantity: number; revenue: number }[];
  ai: { total: number; success: number; granted: number };
  /** Açık indirim kampanyaları (birleşik indirim modülü). */
  promotions: DashPromotion[];
  /** Satışta olup görseli olmayan ürün sayısı. */
  activeWithoutImage: number;
  /** Dönemde başarıyla yapılan iadeler (iade gününe göre). */
  refunds: { total: number; count: number };
};


export async function fetchDashboardData(fromIso: string | null, prevFromIso: string | null): Promise<DashboardData> {
  const db = createAdminClient();
  const now = new Date().toISOString();
  const thirty = new Date(); thirty.setDate(thirty.getDate() - 30);
  const thirtyIso = thirty.toISOString();

  let curQ = db.from("orders").select(`total, "createdAt", "paymentMethod", "paymentStatus", status, "userId"`).neq("type", "reprint");
  if (fromIso) curQ = curQ.gte("createdAt", fromIso);

  let prevQ = db.from("orders").select(`total, "createdAt", "paymentMethod", "paymentStatus", status`).neq("type", "reprint");
  if (prevFromIso && fromIso) prevQ = prevQ.gte("createdAt", prevFromIso).lt("createdAt", fromIso);
  else prevQ = prevQ.gte("createdAt", now); // tüm zamanlar → boş önceki

  const [
    { data: current }, { data: previous }, { data: queueRaw },
    { data: series }, { data: items }, { data: jobs }, { data: grants },
    { data: promotions }, { data: products }, refunds,
  ] = await Promise.all([
    curQ, prevQ,
    // İş kuyruğu: basılmayı/karar bekleyen siparişler, en eskisi önce. Reprint de iştir → type filtresi yok.
    db.from("orders")
      .select(`id, status, total, "createdAt", items:order_items(id), address:addresses!orders_addressId_fkey("fullName", city), buyer:profiles!orders_userId_fkey("fullName")`)
      .in("status", ["CANCEL_REQUESTED", "PENDING", "PREPARING"])
      .or(COMPLETED_ORDER_FILTER)
      .order("createdAt", { ascending: true })
      .limit(8),
    db.from("orders").select(`total, "createdAt", "paymentMethod", "paymentStatus", status`).neq("type", "reprint").gte("createdAt", thirtyIso),
    db.from("order_items").select(`quantity, "unitPrice", product:products(name), order:orders!inner("createdAt", type, status, "paymentMethod", "paymentStatus")`).eq("order.type", "sale").gte("order.createdAt", fromIso ?? thirtyIso),
    db.from("studio_jobs").select(`status, "userId", tool`).gte("createdAt", fromIso ?? thirtyIso),
    db.from("studio_credit_grants").select(`amount, "createdAt"`).gte("createdAt", fromIso ?? thirtyIso),
    db.from("promotions").select("id, name, code, ends_at, used_count, max_uses").eq("is_active", true).order("ends_at", { ascending: true, nullsFirst: false }),
    db.from("products").select(`id, images`).eq("isActive", true),
    fetchRefunds(fromIso),
  ]);

  type QueueRaw = {
    id: string; status: string; total: number | string; createdAt: string;
    items: { id: string }[] | null;
    address: { fullName: string | null; city: string | null } | null;
    buyer: { fullName: string | null } | null;
  };

  return {
    current: (current ?? []) as DashOrder[],
    previous: (previous ?? []) as DashOrder[],
    queue: ((queueRaw ?? []) as unknown as QueueRaw[]).map((o) => ({
      id: o.id, status: o.status, total: o.total, createdAt: o.createdAt,
      buyerName: o.address?.fullName ?? o.buyer?.fullName ?? null,
      city: o.address?.city ?? null,
      itemCount: o.items?.length ?? 0,
    })),
    series30: dailySeries((series ?? []) as DashOrder[], thirtyIso),
    topProducts: topProducts((items ?? []) as unknown as TopItem[]),
    ai: {
      total: (jobs ?? []).length,
      success: (jobs ?? []).filter((j: { status: string }) => j.status === "success").length,
      granted: (grants ?? []).reduce((s: number, g: { amount: number | string }) => s + num(g.amount), 0),
    },
    promotions: (promotions ?? []) as DashPromotion[],
    // images default '{}' (null değil) → görselsiz = boş dizi; JS'te say
    activeWithoutImage: ((products ?? []) as { images: string[] | null }[]).filter((p) => !p.images?.length).length,
    refunds: { total: refunds.reduce((s, r) => s + r.amount, 0), count: refunds.length },
  };
}

// ─── Ürün hareketi (İstatistik sayfası) ────────────────────────────────
export type ProductInsights = {
  leastSold: { items: { name: string; slug: string; quantity: number }[]; unsold: number };
  trending: { name: string; quantity: number }[];
  reprint: { total: number; reasons: { reason: string; count: number }[]; rate: number };
  aiFunnel: { studioUsers: number; converted: number; conversion: number | null; byTool: { tool: string; count: number }[] };
};

export async function fetchProductInsights(fromIso: string | null): Promise<ProductInsights> {
  const db = createAdminClient();
  const thirty = new Date(); thirty.setDate(thirty.getDate() - 30);
  const seven = new Date(); seven.setDate(seven.getDate() - 7);
  const sinceIso = fromIso ?? thirty.toISOString();

  // Hepsi seçili döneme bağlı ("tüm" → filtresiz)
  let paidQ = db.from("orders").select(`"userId", "paymentMethod", "paymentStatus", status`).eq("type", "sale");
  let periodItemsQ = db.from("order_items").select(`"productId", quantity, order:orders!inner(type, status, "paymentMethod", "paymentStatus")`).eq("order.type", "sale");
  let reprintQ = db.from("orders").select(`"reprintReason"`).eq("type", "reprint");
  if (fromIso) {
    paidQ = paidQ.gte("createdAt", fromIso);
    periodItemsQ = periodItemsQ.gte("order.createdAt", fromIso);
    reprintQ = reprintQ.gte("createdAt", fromIso);
  }

  const [
    { data: activeProducts }, { data: periodItems }, { data: trendItems }, { data: reprintRows },
    { data: jobs }, { data: periodOrders },
  ] = await Promise.all([
    db.from("products").select("id, name, slug").eq("isActive", true),
    periodItemsQ,
    db.from("order_items").select(`quantity, "unitPrice", product:products(name), order:orders!inner("createdAt", type, status, "paymentMethod", "paymentStatus")`).eq("order.type", "sale").gte("order.createdAt", seven.toISOString()),
    reprintQ,
    db.from("studio_jobs").select(`status, "userId", tool`).gte("createdAt", sinceIso),
    paidQ,
  ]);
  const sales = ((periodOrders ?? []) as { userId: string | null; paymentMethod: string | null; paymentStatus: string | null; status: string | null }[])
    .filter(isCountedSale);

  // AI Stüdyo → sipariş: studio kullanıcıları ∩ sipariş veren (tamamlanmış) kullanıcılar
  const orderUserIds = new Set(sales.map((o) => o.userId).filter(Boolean) as string[]);

  return {
    leastSold: leastSoldProducts(
      (activeProducts ?? []) as { id: string; name: string; slug: string }[],
      (periodItems ?? []) as unknown as SoldItem[],
    ),
    trending: trendingProducts((trendItems ?? []) as unknown as TopItem[]),
    reprint: reprintStats((reprintRows ?? []) as { reprintReason: string | null }[], sales.length),
    aiFunnel: aiFunnel((jobs ?? []) as unknown as JobRowFull[], orderUserIds),
  };
}

// KPI: tamamlanmış siparişlerden ciro/adet/ort.sepet + önceki döneme % delta
export function aggregateKpis(current: DashOrder[], previous: DashOrder[]) {
  const cur = current.filter(isCountedSale);
  const prev = previous.filter(isCountedSale);
  const sum = (a: DashOrder[]) => a.reduce((s, o) => s + num(o.total), 0);
  const revenue = sum(cur), prevRevenue = sum(prev);
  const count = cur.length, prevCount = prev.length;
  const avg = count ? revenue / count : 0;
  const prevAvg = prevCount ? prevRevenue / prevCount : 0;
  const delta = (c: number, p: number) => (p > 0 ? (c - p) / p : null);
  return {
    revenue, count, avg,
    cancelled: aggregateCancellations(current),
    revenueDelta: delta(revenue, prevRevenue),
    countDelta: delta(count, prevCount),
    avgDelta: delta(avg, prevAvg),
  };
}

// Son 30 gün: gün başına ciro + adet (boş günler 0 ile doldurulur)
export function dailySeries(orders: DashOrder[], fromIso: string): { day: string; total: number; count: number }[] {
  const map = new Map<string, { total: number; count: number }>();
  for (const o of orders.filter(isCountedSale)) {
    const day = istanbulDay(o.createdAt); // TR takvim gününe göre kümele (00:00–03:00 TR siparişi doğru güne yazılsın)
    const e = map.get(day) ?? { total: 0, count: 0 };
    e.total += num(o.total); e.count += 1;
    map.set(day, e);
  }
  const out: { day: string; total: number; count: number }[] = [];
  const todayKey = istanbulDay(new Date());
  // TR offset sabit → setDate(+1) her adımda tam bir TR günü ilerletir; eksen TR tarihine göre
  for (let cur = new Date(fromIso), guard = 0; guard < 400; cur.setDate(cur.getDate() + 1), guard++) {
    const key = istanbulDay(cur);
    const e = map.get(key) ?? { total: 0, count: 0 };
    out.push({ day: key, total: e.total, count: e.count });
    if (key >= todayKey) break;
  }
  return out;
}

// En çok satan ilk 5 ürün (adet + ciro)
export function topProducts(items: TopItem[]): { name: string; quantity: number; revenue: number }[] {
  const map = new Map<string, { name: string; quantity: number; revenue: number }>();
  for (const it of items) {
    if (!it.order || !isFulfilledSale(it.order)) continue; // ödenmemiş / iptal edilmiş sipariş satılmış sayılmaz
    const name = it.product?.name ?? "—";
    const e = map.get(name) ?? { name, quantity: 0, revenue: 0 };
    e.quantity += it.quantity;
    e.revenue += it.quantity * num(it.unitPrice);
    map.set(name, e);
  }
  return [...map.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5);
}

// İndirimler: süresi 7 gün içinde dolacak VEYA dolmuş ama hâlâ "açık" görünen kampanyalar
export function expiringPromotions(promos: DashPromotion[], now = new Date()): (DashPromotion & { expired: boolean })[] {
  const limit = new Date(now); limit.setDate(limit.getDate() + 7);
  return promos
    .filter((p) => p.ends_at && new Date(p.ends_at) <= limit)
    .map((p) => ({ ...p, expired: new Date(p.ends_at!) < now }));
}

// Trend olan ürünler: son 7 günde adet bazında en çok sipariş edilen ilk 5
export function trendingProducts(items: TopItem[]): { name: string; quantity: number }[] {
  const map = new Map<string, number>();
  for (const it of items) {
    if (!it.order || !isFulfilledSale(it.order)) continue;
    const name = it.product?.name ?? "—";
    map.set(name, (map.get(name) ?? 0) + it.quantity);
  }
  return [...map.entries()]
    .map(([name, quantity]) => ({ name, quantity }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);
}

type SoldItem = { productId: string | null; quantity: number; order: SaleLike | null };

// En az satanlar: satıştaki ürünler, dönemde gerçekten satılan (iptal edilmemiş) adede göre artan ilk 5
export function leastSoldProducts(products: { id: string; name: string; slug: string }[], items: SoldItem[]) {
  const qty = new Map<string, number>();
  for (const it of items) {
    if (!it.productId || !it.order || !isFulfilledSale(it.order)) continue;
    qty.set(it.productId, (qty.get(it.productId) ?? 0) + it.quantity);
  }
  const all = products
    .map((p) => ({ name: p.name, slug: p.slug, quantity: qty.get(p.id) ?? 0 }))
    .sort((a, b) => a.quantity - b.quantity || a.name.localeCompare(b.name, "tr"));
  return { items: all.slice(0, 5), unsold: all.filter((p) => p.quantity === 0).length };
}

// Reprint istatistikleri: toplam + sebep dağılımı + satışa oran
export function reprintStats(rows: { reprintReason: string | null }[], saleCount: number) {
  const total = rows.length;
  const rmap = new Map<string, number>();
  for (const r of rows) {
    const reason = r.reprintReason?.trim() || "Belirtilmemiş";
    rmap.set(reason, (rmap.get(reason) ?? 0) + 1);
  }
  const reasons = [...rmap.entries()].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count);
  return { total, reasons, rate: saleCount > 0 ? total / saleCount : 0 };
}

// AI Stüdyo → sipariş dönüşümü: studio kullanan kullanıcılar ∩ sipariş veren + araç bazında işlem
export function aiFunnel(jobs: JobRowFull[], orderUserIds: Set<string>) {
  const studioUserIds = new Set(jobs.map((j) => j.userId).filter(Boolean) as string[]);
  const converted = [...studioUserIds].filter((id) => orderUserIds.has(id)).length;
  const studioUsers = studioUserIds.size;
  const tmap = new Map<string, number>();
  for (const j of jobs) { const t = j.tool ?? "—"; tmap.set(t, (tmap.get(t) ?? 0) + 1); }
  const byTool = [...tmap.entries()].map(([tool, count]) => ({ tool, count })).sort((a, b) => b.count - a.count);
  return { studioUsers, converted, conversion: studioUsers > 0 ? converted / studioUsers : null, byTool };
}
