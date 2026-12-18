"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import type { PaymentSettings } from "@/lib/paymentCost";

const pct = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
const inputCls = "px-3 py-2 rounded-lg border border-border bg-bg text-sm text-text outline-none focus:border-primary transition-colors w-full tabular-nums";

type TierRow = { upTo: string; fixed: string; rate: string };
type Form = { cardFeeRate: string; codFeeTiers: TierRow[] };
const toForm = (s: PaymentSettings): Form => ({
  cardFeeRate: String(s.cardFeeRate),
  codFeeTiers: s.codFeeTiers.map((t) => ({ upTo: t.upTo == null ? "" : String(t.upTo), fixed: String(t.fixed), rate: String(t.rate) })),
});

export default function PaymentSettingsForm({ initial, lastRate }: { initial: PaymentSettings; lastRate: number | null }) {
  const { toast } = useToast();
  const [f, setF] = useState(toForm(initial));
  const [saved, setSaved] = useState(toForm(initial));
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);

  const setTier = (i: number, k: keyof TierRow, v: string) =>
    setF((p) => ({ ...p, codFeeTiers: p.codFeeTiers.map((t, j) => (j === i ? { ...t, [k]: v } : t)) }));
  const addTier = () => setF((p) => ({ ...p, codFeeTiers: [...p.codFeeTiers, { upTo: "", fixed: "0", rate: "0" }] }));
  const removeTier = (i: number) => setF((p) => ({ ...p, codFeeTiers: p.codFeeTiers.filter((_, j) => j !== i) }));

  async function save() {
    setSaving(true);
    const res = await fetch("/api/admin/payment-settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    setSaving(false);
    if (res.ok) {
      // Sunucu kademeleri sıraladı: sayfayı yeniden okumadan aynı sırayı göster
      const sorted = { ...f, codFeeTiers: [...f.codFeeTiers].sort((a, b) => (a.upTo === "" ? Infinity : Number(a.upTo.replace(",", "."))) - (b.upTo === "" ? Infinity : Number(b.upTo.replace(",", ".")))) };
      setF(sorted); setSaved(sorted); toast("Ödeme ayarları kaydedildi.");
    } else toast((await res.json().catch(() => null))?.error ?? "Kaydedilemedi, tekrar deneyin.", "error");
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-white rounded-2xl border border-border p-5 md:p-6 flex flex-col gap-4">
        <div>
          <h2 className="font-serif text-lg text-text">Kartla ödeme · PayTR</h2>
          <p className="mt-1 text-sm text-text-light">
            Her kart siparişinde PayTR&apos;ın kestiği gerçek komisyon PayTR&apos;dan çekilip siparişe yazılır; iadede komisyon geri döner.
            Aşağıdaki oran yalnız PayTR cevap vermezse tahmin için kullanılır.
          </p>
        </div>
        <label className="flex flex-col gap-1.5 sm:max-w-xs">
          <span className="text-sm font-semibold text-text">Tahmini komisyon oranı (%)</span>
          <input inputMode="decimal" value={f.cardFeeRate} onChange={(e) => setF((p) => ({ ...p, cardFeeRate: e.target.value }))} className={inputCls} />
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
            Tahsil edilen tutar, üst sınırı kendisine eşit ya da büyük olan ilk kademeye girer. Üst sınırı boş kademe “ve üstü”dür.
          </p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-text-light">
              <th className="pb-2 pr-2 font-medium">Üst sınır (₺)</th>
              <th className="pb-2 pr-2 font-medium">Sabit ücret (₺)</th>
              <th className="pb-2 pr-2 font-medium">Tutarın %&apos;si</th>
              <th className="pb-2 w-10"><span className="sr-only">Sil</span></th>
            </tr>
          </thead>
          <tbody>
            {f.codFeeTiers.map((t, i) => (
              <tr key={i}>
                <td className="py-1 pr-2"><input aria-label={`${i + 1}. kademe üst sınır`} inputMode="decimal" placeholder="ve üstü" value={t.upTo} onChange={(e) => setTier(i, "upTo", e.target.value)} className={inputCls} /></td>
                <td className="py-1 pr-2"><input aria-label={`${i + 1}. kademe sabit ücret`} inputMode="decimal" value={t.fixed} onChange={(e) => setTier(i, "fixed", e.target.value)} className={inputCls} /></td>
                <td className="py-1 pr-2"><input aria-label={`${i + 1}. kademe yüzde`} inputMode="decimal" value={t.rate} onChange={(e) => setTier(i, "rate", e.target.value)} className={inputCls} /></td>
                <td className="py-1 text-right">
                  <button type="button" onClick={() => removeTier(i)} aria-label={`${i + 1}. kademeyi sil`}
                    className="size-9 rounded-lg text-text-light hover:text-red-700 hover:bg-red-50 transition-colors">×</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {f.codFeeTiers.length === 0 && <p className="text-sm text-text-light">Kademe yok; kapıda ödemede ücret 0 sayılır.</p>}
        <div>
          <button type="button" onClick={addTier} className="px-4 py-2 border border-border bg-white hover:bg-bg text-sm font-semibold text-text rounded-full transition-colors">
            Kademe ekle
          </button>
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
