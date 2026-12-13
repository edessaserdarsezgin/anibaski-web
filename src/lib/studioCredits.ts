// AI Stüdyo / baskı kredisi mantığı — tek kaynak. Tek bakiye: studio_credit_grants
// (kaynak + kalan + son kullanma). Kredi hem AI işleminde hem baskıda harcanır.
// Kazanma: yeni üye (source='signup') + kademeli sipariş kredisi (src/lib/creditTiers.ts).
// Tüm DB erişimi createAdminClient ile.
import { createAdminClient } from "@/lib/supabase/server";
import { orderCreditsFor, type CreditTierRule } from "@/lib/creditTiers";
import { studioResultExpiry } from "@/lib/studioResults";

export type StudioSettings = {
  signupCredits: number;
  orderThreshold: number;
  orderCreditStep: number;
  orderCreditMax: number;
  expiryDays: number;
  dailyAiLimit: number;
};

const DEFAULTS: StudioSettings = {
  signupCredits: 1, orderThreshold: 750, orderCreditStep: 250, orderCreditMax: 10, expiryDays: 365, dailyAiLimit: 5,
};

export async function getSettings(): Promise<StudioSettings> {
  const db = createAdminClient();
  const { data } = await db.from("studio_settings").select("*").eq("id", 1).single();
  if (!data) return DEFAULTS;
  return {
    signupCredits: data.trial_credits ?? DEFAULTS.signupCredits,
    orderThreshold: Number(data.order_threshold),
    orderCreditStep: Number(data.order_credit_step ?? DEFAULTS.orderCreditStep),
    orderCreditMax: data.order_credit_max ?? DEFAULTS.orderCreditMax,
    expiryDays: data.expiry_days,
    dailyAiLimit: data.daily_ai_limit ?? DEFAULTS.dailyAiLimit,
  };
}

export function tierRule(s: StudioSettings): CreditTierRule {
  return { start: s.orderThreshold, step: s.orderCreditStep, max: s.orderCreditMax };
}

const expiryFrom = (s: StudioSettings) => new Date(Date.now() + s.expiryDays * 86_400_000).toISOString();
const UNIQUE_VIOLATION = "23505";

function startOfTodayIso(): string {
  // Günlük AI sınırı TÜRKİYE saatine göre gece 00:00'da yenilenir.
  // createdAt UTC saklandığı için İstanbul'daki bugünün 00:00'ını UTC instant'a çevir.
  // Türkiye 2016'dan beri kalıcı UTC+3, yaz saati yok.
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  return new Date(`${ymd}T00:00:00+03:00`).toISOString();
}

async function todaySuccessCount(userId: string): Promise<number> {
  const db = createAdminClient();
  const { count } = await db
    .from("studio_jobs")
    .select("id", { count: "exact", head: true })
    .eq("userId", userId).eq("status", "success")
    .gte("createdAt", startOfTodayIso());
  return count ?? 0;
}

async function balanceOf(userId: string): Promise<number> {
  const db = createAdminClient();
  const { data } = await db
    .from("studio_credit_grants")
    .select("remaining")
    .eq("userId", userId).gt("remaining", 0).gt("expiresAt", new Date().toISOString());
  return (data ?? []).reduce((a, g) => a + g.remaining, 0);
}

/** Yeni üyenin hoş geldin kredisi — üye başına bir kez (unique index), ilk kredi sorgusunda verilir. */
async function ensureSignupCredits(userId: string, s: StudioSettings): Promise<void> {
  if (s.signupCredits <= 0) return;
  const db = createAdminClient();
  const { count } = await db
    .from("studio_credit_grants")
    .select("id", { count: "exact", head: true })
    .eq("userId", userId).eq("source", "signup");
  if ((count ?? 0) > 0) return;
  const { error } = await db.from("studio_credit_grants").insert({
    userId, amount: s.signupCredits, remaining: s.signupCredits, expiresAt: expiryFrom(s), source: "signup",
  });
  if (error && error.code !== UNIQUE_VIOLATION) throw error;
}

export type CreditStatus = { balance: number; usedToday: number; dailyLimit: number; remainingToday: number };

export async function getCreditStatus(userId: string): Promise<CreditStatus> {
  const s = await getSettings();
  await ensureSignupCredits(userId, s);
  const [balance, usedToday] = await Promise.all([balanceOf(userId), todaySuccessCount(userId)]);
  return { balance, usedToday, dailyLimit: s.dailyAiLimit, remainingToday: Math.max(0, s.dailyAiLimit - usedToday) };
}

export type CreditStats = {
  usedToday: number;
  usedWeek: number;
  usedMonth: number;
  usedTotal: number;
  grants: { remaining: number; expiresAt: string; source: string }[];
};

/** Kullanım istatistikleri: başarılı işlem sayıları (gün/hafta/ay/toplam) + aktif grant'ların geçerlilik takibi. */
export async function getCreditStats(userId: string): Promise<CreditStats> {
  const db = createAdminClient();
  const now = Date.now();
  const sinceIso = (ms: number) => new Date(now - ms).toISOString();

  async function successCount(fromIso?: string): Promise<number> {
    let q = db
      .from("studio_jobs")
      .select("id", { count: "exact", head: true })
      .eq("userId", userId).eq("status", "success");
    if (fromIso) q = q.gte("createdAt", fromIso);
    const { count } = await q;
    return count ?? 0;
  }

  const [usedToday, usedWeek, usedMonth, usedTotal, grantsRes] = await Promise.all([
    successCount(startOfTodayIso()),
    successCount(sinceIso(7 * 86_400_000)),
    successCount(sinceIso(30 * 86_400_000)),
    successCount(),
    db.from("studio_credit_grants")
      .select("remaining, expiresAt, source")
      .eq("userId", userId).gt("remaining", 0).gt("expiresAt", new Date().toISOString())
      .order("expiresAt", { ascending: true }),
  ]);

  return {
    usedToday, usedWeek, usedMonth, usedTotal,
    grants: (grantsRes.data ?? []) as CreditStats["grants"],
  };
}

/** AI işleminden ÖNCE: kredi var mı, günlük sınır doldu mu? */
export async function checkAiAllowance(userId: string): Promise<{ ok: true } | { ok: false; reason: "credits" | "daily" }> {
  const st = await getCreditStatus(userId);
  if (st.balance <= 0) return { ok: false, reason: "credits" };
  if (st.remainingToday <= 0) return { ok: false, reason: "daily" };
  return { ok: true };
}

/** Bakiyeden `n` kredi düş — en yakın son kullanma tarihlisinden başlayarak. Düşülen miktarı döner. */
export async function spendCredits(userId: string, n: number): Promise<number> {
  const db = createAdminClient();
  const { data: grants } = await db
    .from("studio_credit_grants")
    .select("id, remaining")
    .eq("userId", userId).gt("remaining", 0).gt("expiresAt", new Date().toISOString())
    .order("expiresAt", { ascending: true });
  let left = n;
  for (const g of grants ?? []) {
    if (left <= 0) break;
    const dec = Math.min(g.remaining, left);
    await db.from("studio_credit_grants").update({ remaining: g.remaining - dec }).eq("id", g.id);
    left -= dec;
  }
  return n - left;
}

/** Başarılı AI işlemi: 1 kredi düş + kaydet (sonuç anahtarı varsa saklama süresiyle). Job id döner. */
export async function recordSuccess(userId: string, tool: string, resultPath: string | null = null): Promise<string | null> {
  await spendCredits(userId, 1);
  const db = createAdminClient();
  const { data } = await db
    .from("studio_jobs")
    .insert({
      userId, tool, status: "success",
      result_path: resultPath,
      result_expires_at: resultPath ? studioResultExpiry() : null,
    })
    .select("id")
    .single();
  return data?.id ?? null;
}

/** Hatalı işlem — kredi harcanmaz, yalnız kayıt. */
export async function recordError(userId: string, tool: string): Promise<void> {
  const db = createAdminClient();
  await db.from("studio_jobs").insert({ userId, tool, status: "error" });
}

/** Ödenen sipariş için kademeli kredi. `amount` = kargo hariç, indirim sonrası tutar.
 *  Sipariş başına bir kez (unique index): tekrar çağrı sessizce yok sayılır. Verilen krediyi döner. */
export async function grantOrderCredits(userId: string, amount: number, orderId: string): Promise<number> {
  const s = await getSettings();
  const credits = orderCreditsFor(amount, tierRule(s));
  if (credits <= 0) return 0;
  const db = createAdminClient();
  const { error } = await db.from("studio_credit_grants").insert({
    userId, amount: credits, remaining: credits, expiresAt: expiryFrom(s), source: "order", orderId,
  });
  if (error) {
    if (error.code === UNIQUE_VIOLATION) return 0;
    throw error;
  }
  return credits;
}

/** Sipariş iptal/iade: o siparişten gelen KULLANILMAMIŞ krediyi geri al. */
export async function revokeOrderCredits(orderId: string): Promise<void> {
  const db = createAdminClient();
  await db.from("studio_credit_grants").update({ remaining: 0 }).eq("orderId", orderId).eq("source", "order");
}

/** Kredi baskılı sipariş iptal: harcanan krediyi iade et (sipariş başına bir kez, unique index). */
export async function refundOrderCredits(userId: string, orderId: string, amount: number): Promise<void> {
  if (amount <= 0) return;
  const s = await getSettings();
  const db = createAdminClient();
  const { error } = await db.from("studio_credit_grants").insert({
    userId, amount, remaining: amount, expiresAt: expiryFrom(s), source: "refund", orderId,
  });
  if (error && error.code !== UNIQUE_VIOLATION) throw error;
}

/** Siparişin kredi tabanı: kargo hariç, indirim sonrası. */
export function creditBaseOf(order: { subtotal: number | string | null; discount_amount?: number | string | null }): number {
  return Math.max(0, Number(order.subtotal ?? 0) - Number(order.discount_amount ?? 0));
}

/** Admin manuel düzeltme. delta>0 → grant ekle; delta<0 → en yakın expiry'den düş. */
export async function adjustCredits(userId: string, delta: number, note?: string): Promise<void> {
  if (delta > 0) {
    const s = await getSettings();
    const db = createAdminClient();
    await db.from("studio_credit_grants").insert({
      userId, amount: delta, remaining: delta, expiresAt: expiryFrom(s), source: "manual", note: note ?? null,
    });
    return;
  }
  await spendCredits(userId, -delta);
}
