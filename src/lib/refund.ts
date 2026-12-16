// İade için saf yardımcılar — istemci (form doğrulama) ve sunucu (asıl doğrulama) aynı kuralı kullanır.

/**
 * Admin'in yazdığı tutarı kuruş hassasiyetinde sayıya çevirir.
 * Kabul: "249,80" · "249.80" · "1.249,80" · "1249" · 249.8. Geçersiz ya da 2'den fazla ondalık → null.
 */
export function parseRefundAmount(input: string | number): number | null {
  if (typeof input === "number") {
    if (!Number.isFinite(input)) return null;
    const cents = Math.round(input * 100);
    return Math.abs(cents - input * 100) < 1e-6 ? cents / 100 : null;
  }
  let s = input.replace(/\s|₺|TL/gi, "");
  if (!s) return null;
  if (s.includes(",")) {
    // Türkçe biçim: nokta binlik ayırıcı, virgül ondalık
    if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(s)) return null;
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (!/^\d+(\.\d{1,2})?$/.test(s)) {
    return null;
  }
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

/** İade edilebilir kalan tutar (kuruş yuvarlamalı). */
export function refundableRemaining(total: number, refunded: number): number {
  return Math.max(0, Math.round((total - refunded) * 100) / 100);
}

/** Tutar kontrolü: hata mesajı ya da null. Son söz yine DB'de (reserve_order_refund). */
export function refundAmountError(amount: number | null, remaining: number): string | null {
  if (amount === null) return "Geçerli bir tutar girin (örnek: 249,80).";
  if (amount <= 0) return "Tutar sıfırdan büyük olmalı.";
  if (amount > remaining) return `En fazla ${remaining.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} ₺ iade edilebilir.`;
  return null;
}

export const REFUND_REASON_MIN = 3;
export const REFUND_REASON_MAX = 500;

export type RefundRecord = {
  id: string;
  amount: number;
  reason: string;
  status: "pending" | "success" | "failed";
  error_message: string | null;
  created_at: string;
  resolved_at: string | null;
  /** PayTR/banka ayrıntıları — iade bankaya iletilince (birkaç dk) dolar. */
  paytr_auth_code: string | null;
  paytr_ref_num: string | null;
  bank_completed_at: string | null;
  card_masked: string | null;
};
