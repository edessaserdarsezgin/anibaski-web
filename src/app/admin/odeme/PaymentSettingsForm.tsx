"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import type { PaymentSettings } from "@/lib/paymentCost";

const pct = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
const inputCls = "px-4 py-2.5 rounded-lg border border-border bg-bg text-sm text-text outline-none focus:border-primary transition-colors w-full tabular-nums";

export default function PaymentSettingsForm({ initial, lastRate }: { initial: PaymentSettings; lastRate: number | null }) {
  const { toast } = useToast();
  const toForm = (s: PaymentSettings) => ({ cardFeeRate: String(s.cardFeeRate), codFeeFixed: String(s.codFeeFixed), codFeeRate: String(s.codFeeRate) });
  const [f, setF] = useState(toForm(initial));
  const [saved, setSaved] = useState(toForm(initial));
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  async function save() {
    setSaving(true);
    const res = await fetch("/api/admin/payment-settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    setSaving(false);
    if (res.ok) { setSaved(f); toast("Ödeme ayarları kaydedildi."); }
    else toast((await res.json().catch(() => null))?.error ?? "Kaydedilemedi, tekrar deneyin.", "error");
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-white rounded-2xl border border-border p-5 md:p-6 flex flex-col gap-4">
        <div>
          <h2 className="font-serif text-lg text-text">Kartla ödeme · PayTR</h2>
          <p className="mt-1 text-sm text-text-light">
            Her kart siparişinde PayTR&apos;ın kestiği gerçek komisyon PayTR&apos;dan çekilip siparişe yazılır.
            Aşağıdaki oran yalnız PayTR cevap vermezse tahmin için kullanılır.
          </p>
        </div>
        <label className="flex flex-col gap-1.5 sm:max-w-xs">
          <span className="text-sm font-semibold text-text">Tahmini komisyon oranı (%)</span>
          <input inputMode="decimal" value={f.cardFeeRate} onChange={set("cardFeeRate")} className={inputCls} />
          <span className="text-xs text-text-light">
            {lastRate != null ? `PayTR'ın son siparişte kestiği oran: %${pct(lastRate)}` : "Henüz PayTR'dan oran çekilmedi."}
          </span>
        </label>
      </section>

      <section className="bg-white rounded-2xl border border-border p-5 md:p-6 flex flex-col gap-4">
        <div>
          <h2 className="font-serif text-lg text-text">Kapıda ödeme · kargo firması tahsilat ücreti</h2>
          <p className="mt-1 text-sm text-text-light">
            Kargo firmasının kapıda tahsilat için sizden kestiği ücret (müşteriden alınan hizmet bedeli değil).
            Sözleşmenizdeki sabit tutarı ve/veya oranı girin.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-text">Sipariş başına sabit (₺)</span>
            <input inputMode="decimal" value={f.codFeeFixed} onChange={set("codFeeFixed")} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-text">Tahsil edilen tutarın yüzdesi (%)</span>
            <input inputMode="decimal" value={f.codFeeRate} onChange={set("codFeeRate")} className={inputCls} />
          </label>
        </div>
      </section>

      <div>
        <button type="button" onClick={save} disabled={!dirty || saving}
          className="px-5 py-2.5 rounded-lg bg-primary text-white text-sm font-semibold disabled:opacity-50 hover:bg-primary-hover transition-colors">
          {saving ? "Kaydediliyor…" : "Değişiklikleri kaydet"}
        </button>
      </div>
    </div>
  );
}
