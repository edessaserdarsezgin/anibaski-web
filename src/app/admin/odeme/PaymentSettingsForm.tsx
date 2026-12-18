"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import type { PaymentSettings } from "@/lib/paymentCost";
import TierTable, { sortRows, type TierRow } from "./TierTable";

const pct = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
const inputCls = "px-3 py-2 rounded-lg border border-border bg-bg text-sm text-text outline-none focus:border-primary transition-colors w-full tabular-nums";
const str = (v: number | null) => (v == null ? "" : String(v));

type Form = { cardFeeRate: string; codFeeTiers: TierRow[]; shippingCostTiers: TierRow[] };
const toForm = (s: PaymentSettings): Form => ({
  cardFeeRate: String(s.cardFeeRate),
  codFeeTiers: s.codFeeTiers.map((t) => ({ upTo: str(t.upTo), fixed: str(t.fixed), rate: str(t.rate) })),
  shippingCostTiers: s.shippingCostTiers.map((t) => ({ upTo: str(t.upTo), fixed: str(t.fixed), perDesi: str(t.perDesi) })),
});

const COD_COLUMNS = [
  { key: "upTo", label: "Tutar üst sınırı (₺)", placeholder: "ve üstü" },
  { key: "fixed", label: "Sabit ücret (₺)" },
  { key: "rate", label: "Tutarın %'si" },
];
const SHIPPING_COLUMNS = [
  { key: "upTo", label: "Desi üst sınırı", placeholder: "ve üstü" },
  { key: "fixed", label: "Ücret (₺)" },
  { key: "perDesi", label: "İlave desi başına (₺)" },
];

export default function PaymentSettingsForm({ initial, lastRate }: { initial: PaymentSettings; lastRate: number | null }) {
  const { toast } = useToast();
  const [f, setF] = useState(toForm(initial));
  const [saved, setSaved] = useState(toForm(initial));
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);

  async function save() {
    setSaving(true);
    const res = await fetch("/api/admin/payment-settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    setSaving(false);
    if (res.ok) {
      const next = { ...f, codFeeTiers: sortRows(f.codFeeTiers), shippingCostTiers: sortRows(f.shippingCostTiers) };
      setF(next); setSaved(next); toast("Ödeme ayarları kaydedildi.");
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
            Tahsil edilen tutar, üst sınırı kendisine eşit ya da büyük olan ilk kademeye girer.
          </p>
        </div>
        <TierTable name="Kapıda ücret" columns={COD_COLUMNS} rows={f.codFeeTiers} onChange={(rows) => setF((p) => ({ ...p, codFeeTiers: rows }))} />
      </section>

      <section className="bg-white rounded-2xl border border-border p-5 md:p-6 flex flex-col gap-4">
        <div>
          <h2 className="font-serif text-lg text-text">Kargo maliyeti · taşıyıcıya ödenen</h2>
          <p className="mt-1 text-sm text-text-light">
            Anlaşmalı kargo tarifeniz. Siparişin desisi (elle girilen, yoksa ürün ölçülerinden) üst sınırı kendisine eşit ya da büyük olan ilk kademeye girer.
            İlave desi ücreti, önceki kademenin sınırını aşan her desi için eklenir. Ürün ölçüsü eksik siparişte desi bilinmez; en düşük kademe tahmini kullanılır.
          </p>
        </div>
        <TierTable name="Kargo" columns={SHIPPING_COLUMNS} rows={f.shippingCostTiers} onChange={(rows) => setF((p) => ({ ...p, shippingCostTiers: rows }))} />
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
