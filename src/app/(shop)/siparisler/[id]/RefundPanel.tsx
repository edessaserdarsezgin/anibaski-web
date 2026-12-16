"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/ToastProvider";
import {
  parseRefundAmount, refundAmountError, refundableRemaining,
  REFUND_REASON_MAX, REFUND_REASON_MIN, type RefundRecord,
} from "@/lib/refund";

const tl = (n: number) => `${n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`;
const dt = (s: string) => new Date(s).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Istanbul" });
const REASONS = ["Sipariş iptali", "Baskı kusuru", "Kargo hasarı", "Kargo ücreti iadesi"];
// Bu süreden yeni "beklemede" kayıt büyük ihtimalle hâlâ PayTR'a gidiyor; elle kapatma o zaman açılır.
const PENDING_GRACE_MS = 60_000;

const STATUS_BADGE: Record<RefundRecord["status"], { label: string; cls: string }> = {
  success: { label: "İade edildi", cls: "bg-green-50 text-green-700 border-green-200" },
  failed: { label: "Başarısız", cls: "bg-red-50 text-red-700 border-red-200" },
  pending: { label: "Sonuç belirsiz", cls: "bg-amber-50 text-amber-800 border-amber-200" },
};

export default function RefundPanel({ orderId, total, refunded, shippingFee, cancelled, refunds }: {
  orderId: string; total: number; refunded: number; shippingFee: number; cancelled: boolean; refunds: RefundRecord[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const remaining = refundableRemaining(total, refunded);
  const pending = refunds.find((r) => r.status === "pending");
  const [amountText, setAmountText] = useState("");
  const [reason, setReason] = useState("");
  const [step, setStep] = useState<"form" | "confirm">("form");
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => new Date().getTime());

  const amount = parseRefundAmount(amountText);
  const amountErr = amountText ? refundAmountError(amount, remaining) : null;
  const reasonOk = reason.trim().length >= REFUND_REASON_MIN;
  const canContinue = !!amountText && !amountErr && reasonOk && !pending;

  async function submit() {
    if (busy || !canContinue || !ack || amount === null) return;
    setBusy(true);
    const res = await fetch(`/api/admin/orders/${orderId}/refund`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: amountText, reason: reason.trim() }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      toast(`${tl(amount)} iade edildi. Müşteriye e-posta gönderildi.`, "success");
      setAmountText(""); setReason("");
    } else {
      toast(data.error ?? "İade yapılamadı.", "error");
    }
    setStep("form"); setAck(false); setBusy(false);
    router.refresh();
  }

  async function resolve(refundId: string, outcome: "success" | "failed") {
    const msg = outcome === "success"
      ? "PayTR panelinde bu iade GÖRÜNÜYOR mu? Kayıt 'iade edildi' olarak kapanacak ve müşteriye e-posta gidecek."
      : "PayTR panelinde bu iade GÖRÜNMÜYOR mu? Kayıt 'başarısız' olarak kapanacak, yeniden iade yapabileceksiniz.";
    if (busy || !confirm(msg)) return;
    setBusy(true);
    const res = await fetch(`/api/admin/orders/${orderId}/refund`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refundId, outcome }),
    });
    const data = await res.json().catch(() => ({}));
    toast(res.ok ? "İade kaydı sonuçlandırıldı." : (data.error ?? "Kaydedilemedi."), res.ok ? "success" : "error");
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="bg-white rounded-2xl border border-border p-5">
      <h2 className="font-serif text-lg text-text mb-3">Ücret iadesi</h2>

      {cancelled && refunded === 0 && !pending && (
        <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Sipariş iptal edildi ama ücret henüz iade edilmedi.
        </p>
      )}

      <dl className="grid grid-cols-3 gap-2 text-center text-sm">
        <div className="rounded-lg bg-bg px-2 py-2"><dt className="text-xs text-text-light">Ödenen</dt><dd className="font-semibold">{tl(total)}</dd></div>
        <div className="rounded-lg bg-bg px-2 py-2"><dt className="text-xs text-text-light">İade edilen</dt><dd className="font-semibold">{tl(refunded)}</dd></div>
        <div className="rounded-lg bg-bg px-2 py-2"><dt className="text-xs text-text-light">Kalan</dt><dd className="font-semibold text-primary-text">{tl(remaining)}</dd></div>
      </dl>

      {refunds.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2">
          {refunds.map((r) => {
            const b = STATUS_BADGE[r.status];
            const canResolve = r.status === "pending" && now - new Date(r.created_at).getTime() > PENDING_GRACE_MS;
            return (
              <li key={r.id} className="rounded-lg border border-border px-3 py-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{tl(r.amount)}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${b.cls}`}>{b.label}</span>
                </div>
                <p className="text-xs text-text-light">{dt(r.created_at)} · {r.reason}</p>
                {r.status === "success" && (
                  r.paytr_ref_num ? (
                    <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
                      <dt className="text-text-light">Onay kodu</dt><dd className="font-mono text-text">{r.paytr_auth_code ?? "—"}</dd>
                      <dt className="text-text-light">Banka ref. no</dt><dd className="font-mono text-text">{r.paytr_ref_num}</dd>
                      {r.bank_completed_at && <><dt className="text-text-light">Bankaya iletildi</dt><dd className="text-text">{dt(r.bank_completed_at)}</dd></>}
                      {r.card_masked && <><dt className="text-text-light">Kart</dt><dd className="font-mono text-text">{r.card_masked}</dd></>}
                    </dl>
                  ) : (
                    <p className="mt-1 text-xs text-text-light">Banka onay kodu birkaç dakika içinde oluşur; sayfayı sonra yenileyin.</p>
                  )
                )}
                {r.error_message && r.status !== "success" && <p className="mt-1 text-xs text-red-700">{r.error_message}</p>}
                {r.status === "pending" && (
                  canResolve ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <p className="w-full text-xs text-amber-800">PayTR cevabı alınamadı. Mağaza Paneli › İşlemler bölümünde bu siparişin iadesine bakıp sonucu işaretleyin:</p>
                      <button type="button" disabled={busy} onClick={() => resolve(r.id, "success")}
                        className="rounded-lg border border-green-300 px-3 py-1.5 text-xs font-semibold text-green-800 hover:bg-green-50 disabled:opacity-50">
                        Panelde görünüyor
                      </button>
                      <button type="button" disabled={busy} onClick={() => resolve(r.id, "failed")}
                        className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-text hover:bg-bg disabled:opacity-50">
                        Panelde yok
                      </button>
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-amber-800">İşleniyor… Bir dakika içinde sayfayı yenileyin.</p>
                  )
                )}
              </li>
            );
          })}
        </ul>
      )}

      {remaining > 0 && !pending && (
        step === "form" ? (
          <div className="mt-4 flex flex-col gap-3">
            <div>
              <label htmlFor="refund-amount" className="text-sm font-semibold text-text">İade tutarı (₺)</label>
              <input id="refund-amount" inputMode="decimal" autoComplete="off" value={amountText}
                onChange={(e) => setAmountText(e.target.value)} placeholder={remaining.toLocaleString("tr-TR", { minimumFractionDigits: 2 })}
                aria-invalid={!!amountErr} aria-describedby="refund-amount-help"
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none aria-[invalid=true]:border-red-400" />
              <p id="refund-amount-help" className={`mt-1 text-xs ${amountErr ? "text-red-700" : "text-text-light"}`}>
                {amountErr ?? `En fazla ${tl(remaining)}.`}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => setAmountText(remaining.toFixed(2).replace(".", ","))}
                  className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-text hover:border-primary">
                  Tamamı ({tl(remaining)})
                </button>
                {shippingFee > 0 && shippingFee <= remaining && (
                  <button type="button" onClick={() => { setAmountText(shippingFee.toFixed(2).replace(".", ",")); if (!reason) setReason("Kargo ücreti iadesi"); }}
                    className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-text hover:border-primary">
                    Kargo ücreti ({tl(shippingFee)})
                  </button>
                )}
              </div>
            </div>
            <div>
              <label htmlFor="refund-reason" className="text-sm font-semibold text-text">Sebep</label>
              <textarea id="refund-reason" rows={2} maxLength={REFUND_REASON_MAX} value={reason} onChange={(e) => setReason(e.target.value)}
                placeholder="Örnek: Baskı kusuru, 2 adet yeniden basılamadı"
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none" />
              <div className="mt-1 flex flex-wrap gap-2">
                {REASONS.map((r) => (
                  <button key={r} type="button" onClick={() => setReason(r)}
                    className="rounded-full bg-bg px-3 py-1 text-xs text-text-light hover:text-text">{r}</button>
                ))}
              </div>
            </div>
            <button type="button" disabled={!canContinue} onClick={() => setStep("confirm")}
              className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-text disabled:cursor-not-allowed disabled:opacity-50">
              İadeyi gözden geçir
            </button>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4" role="alertdialog" aria-labelledby="refund-confirm-title">
            <p id="refund-confirm-title" className="text-sm text-red-900">
              <strong>{amount !== null && tl(amount)}</strong> müşterinin kartına iade edilecek.
              {amount !== null && amount >= remaining ? " Bu, kalan tutarın tamamı." : ""}
            </p>
            <p className="mt-1 text-xs text-red-800">Sebep: {reason.trim()}</p>
            <label className="mt-3 flex items-start gap-2 text-sm text-red-900">
              <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5 size-4 accent-red-600" />
              Para iadesinin geri alınamayacağını anlıyorum.
            </label>
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={!ack || busy} onClick={submit}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">
                {busy ? "PayTR'a gönderiliyor…" : `${amount !== null ? tl(amount) : ""} iade et`}
              </button>
              <button type="button" disabled={busy} onClick={() => { setStep("form"); setAck(false); }}
                className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-800 hover:bg-red-100 disabled:opacity-50">
                Vazgeç
              </button>
            </div>
          </div>
        )
      )}

      {remaining === 0 && <p className="mt-3 text-sm text-text-light">Ödemenin tamamı iade edildi.</p>}
    </div>
  );
}
