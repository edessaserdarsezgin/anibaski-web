import crypto from "crypto";

const PAYTR_STATUS_URL = "https://www.paytr.com/odeme/durum-sorgu";

export type PaytrReturn = {
  amount: number;
  referenceNo: string | null;
  authCode: string | null;
  refNum: string | null;
  completedAt: string | null;
};
/** Ödemeden PayTR'ın kestiği tutar; iadeler bu rakamı değiştirmez. */
export type PaytrFee = { fee: number; rate: number | null; net: number };
export type PaytrStatus = { cardMasked: string | null; returns: PaytrReturn[]; fee: PaytrFee | null };

/** PayTR tutarları "243.55" gibi metin gelir; sayı değilse null. */
export function paytrFee(j: { kesinti_tutari?: unknown; kesinti_orani?: unknown; net_tutar?: unknown }): PaytrFee | null {
  const n = (v: unknown) => (v == null || v === "" ? NaN : Number(v));
  const fee = n(j.kesinti_tutari), net = n(j.net_tutar), rate = n(j.kesinti_orani);
  if (!Number.isFinite(fee) || !Number.isFinite(net)) return null;
  return { fee, net, rate: Number.isFinite(rate) ? rate : null };
}

/** PayTR tarihleri İstanbul saatiyle "YYYY-MM-DD HH:mm:ss" gelir → ISO. */
export function paytrDate(s: unknown): string | null {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) return null;
  return new Date(`${s.replace(" ", "T")}+03:00`).toISOString();
}

/** Maskeli kart: yalnız ilk 6 + son 4 saklanır (PCI-DSS'in izin verdiğinden fazlası değil). */
export function maskCard(pan: unknown): string | null {
  if (typeof pan !== "string") return null;
  // PayTR biçimi "455359AAA6747" / "53560144****3115" gibi: baştaki 6 ve sondaki 4 rakam alınır
  const m = pan.replace(/\s/g, "").match(/^(\d{6})\S*?(\d{4})$/);
  return m ? `${m[1]}******${m[2]}` : null;
}

/** Siparişin PayTR kaydı (ödeme + iadeler). Hata/erişilemezse null — çağıran akışı bozmaz. */
export async function queryPaytrStatus(merchantOid: string): Promise<PaytrStatus | null> {
  const merchantId = process.env.PAYTR_MERCHANT_ID?.trim();
  const merchantKey = process.env.PAYTR_MERCHANT_KEY?.trim();
  const merchantSalt = process.env.PAYTR_MERCHANT_SALT?.trim();
  if (!merchantId || !merchantKey || !merchantSalt) return null;
  const paytr_token = crypto.createHmac("sha256", merchantKey).update(merchantId + merchantOid + merchantSalt).digest("base64");
  try {
    const res = await fetch(PAYTR_STATUS_URL, {
      method: "POST",
      body: new URLSearchParams({ merchant_id: merchantId, merchant_oid: merchantOid, paytr_token }),
      signal: AbortSignal.timeout(8_000),
    });
    const j = await res.json() as { status?: string; masked_pan?: unknown; returns?: unknown; kesinti_tutari?: unknown; kesinti_orani?: unknown; net_tutar?: unknown };
    if (j.status !== "success") return null;
    const returns = Array.isArray(j.returns) ? j.returns as Record<string, unknown>[] : [];
    return {
      cardMasked: maskCard(j.masked_pan),
      fee: paytrFee(j),
      returns: returns.map((r) => ({
        amount: Number(r.return_amount ?? 0),
        referenceNo: typeof r.reference_no === "string" ? r.reference_no : null,
        authCode: r.return_auth_code != null ? String(r.return_auth_code) : null,
        refNum: r.return_ref_num != null ? String(r.return_ref_num) : null,
        completedAt: paytrDate(r.date_completed),
      })),
    };
  } catch {
    return null;
  }
}
