import crypto from "crypto";

const PAYTR_REFUND_URL = "https://www.paytr.com/odeme/iade";

export type PaytrRefundResult =
  | { kind: "success" }
  /** PayTR açıkça reddetti → para çıkmadı, kayıt "başarısız" kapanır. */
  | { kind: "rejected"; message: string }
  /** Cevap alınamadı/okunamadı → para çıkmış olabilir; kayıt "beklemede" kalır, panelden kontrol edilir. */
  | { kind: "unknown"; message: string };

/** PayTR iade token'ı: base64(HMAC-SHA256(merchant_id + merchant_oid + return_amount + merchant_salt, merchant_key)). */
export function refundToken(p: { merchantId: string; merchantOid: string; returnAmount: string; merchantKey: string; merchantSalt: string }): string {
  return crypto
    .createHmac("sha256", p.merchantKey)
    .update(p.merchantId + p.merchantOid + p.returnAmount + p.merchantSalt)
    .digest("base64");
}

export async function requestPaytrRefund(p: { merchantOid: string; amount: number; referenceNo: string }): Promise<PaytrRefundResult> {
  const merchantId = process.env.PAYTR_MERCHANT_ID?.trim();
  const merchantKey = process.env.PAYTR_MERCHANT_KEY?.trim();
  const merchantSalt = process.env.PAYTR_MERCHANT_SALT?.trim();
  if (!merchantId || !merchantKey || !merchantSalt) {
    return { kind: "rejected", message: "PayTR bilgileri sunucuda tanımlı değil." };
  }
  const returnAmount = p.amount.toFixed(2);
  const body = new URLSearchParams({
    merchant_id: merchantId,
    merchant_oid: p.merchantOid,
    return_amount: returnAmount,
    reference_no: p.referenceNo,
    paytr_token: refundToken({ merchantId, merchantOid: p.merchantOid, returnAmount, merchantKey, merchantSalt }),
  });

  let text: string;
  try {
    const res = await fetch(PAYTR_REFUND_URL, { method: "POST", body, signal: AbortSignal.timeout(25_000) });
    text = await res.text();
  } catch (e) {
    return { kind: "unknown", message: `PayTR'a ulaşılamadı (${e instanceof Error ? e.name : "hata"}).` };
  }

  let data: { status?: string; err_msg?: string; err_no?: string | number };
  try {
    data = JSON.parse(text);
  } catch {
    return { kind: "unknown", message: "PayTR cevabı okunamadı." };
  }
  if (data.status === "success") return { kind: "success" };
  if (data.status === "failed" || data.status === "error") {
    return { kind: "rejected", message: data.err_msg ? `PayTR: ${data.err_msg}` : "PayTR iadeyi reddetti." };
  }
  return { kind: "unknown", message: "PayTR beklenmeyen bir cevap döndü." };
}
