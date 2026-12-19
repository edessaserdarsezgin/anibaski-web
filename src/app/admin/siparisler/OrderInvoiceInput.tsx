"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/ToastProvider";
import { INVOICE_NUMBER_MAX } from "@/lib/invoices";

// Siparişin faturası: numara girilir (ya da numarasız "kesildi" işaretlenir). Kesilmemişse amber rozet.
export default function OrderInvoiceInput({ orderId, number, date, expected }: {
  orderId: string;
  number: string | null;
  date: string | null;
  /** Fatura bekleniyor mu (iptal değil) — değilse "kesilmedi" uyarısı gösterilmez */
  expected: boolean;
}) {
  const initial = number ?? "";
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const router = useRouter();
  const dirty = value.trim() !== initial;

  async function send(body: object, ok: string) {
    setSaving(true);
    const res = await fetch(`/api/admin/orders/${orderId}/invoice`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setSaving(false);
    if (res.ok) { toast(ok); router.refresh(); }
    else toast((await res.json().catch(() => null))?.error ?? "Fatura kaydedilemedi.", "error");
  }

  const dateText = date ? new Date(`${date}T12:00:00`).toLocaleDateString("tr-TR") : null;

  return (
    <div className="mt-1.5 flex flex-col gap-1">
      <div className="flex items-center gap-1.5 flex-wrap">
        <label htmlFor={`inv-${orderId}`} className="text-xs text-text-light whitespace-nowrap">Fatura no</label>
        <input
          id={`inv-${orderId}`}
          value={value}
          maxLength={INVOICE_NUMBER_MAX}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && dirty && value.trim()) send({ number: value }, "Fatura no kaydedildi."); }}
          placeholder="ör. ABC2026000000001"
          className="w-40 text-xs px-2 py-1 rounded-lg border border-border bg-white text-text outline-none focus:border-primary transition-colors"
        />
        {dirty && value.trim() ? (
          <button onClick={() => send({ number: value }, "Fatura no kaydedildi.")} disabled={saving}
            className="text-xs px-2.5 py-1 bg-primary text-white rounded-lg font-semibold disabled:opacity-40 hover:bg-primary-hover transition-colors">
            {saving ? "…" : "Kaydet"}
          </button>
        ) : date ? (
          <button onClick={() => { if (confirm("Fatura kaydı kaldırılsın mı? (Sipariş 'faturası kesilmemiş' olur.)")) { setValue(""); send({ clear: true }, "Fatura kaydı kaldırıldı."); } }}
            disabled={saving} className="text-xs text-text-light hover:text-text font-semibold">Kaldır</button>
        ) : (
          <button onClick={() => send({ number: null, issued: true }, "Fatura kesildi olarak işaretlendi.")} disabled={saving}
            className="text-xs text-text-light hover:text-text font-semibold whitespace-nowrap">Numarasız kesildi</button>
        )}
      </div>
      {date ? (
        <span className="text-xs text-green-700">Fatura kesildi · {dateText}{number ? "" : " (numara girilmedi)"}</span>
      ) : expected && (
        <span className="self-start px-1.5 py-0.5 rounded border text-xs font-semibold bg-amber-50 text-amber-800 border-amber-200">Fatura kesilmedi</span>
      )}
    </div>
  );
}
