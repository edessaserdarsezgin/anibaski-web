"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import CustomSelect from "@/components/ui/CustomSelect";
import { VAT_RATE_OPTIONS } from "@/lib/vat";
import type { TaxSettings } from "@/lib/vatSettings";

const options = VAT_RATE_OPTIONS.map((r) => ({ value: String(r), label: `%${r}` }));

export default function TaxSettingsForm({ initial }: { initial: TaxSettings }) {
  const { toast } = useToast();
  const [s, setS] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const dirty = s.defaultVatRate !== saved.defaultVatRate || s.feeVatRate !== saved.feeVatRate;

  async function save() {
    setSaving(true);
    const res = await fetch("/api/admin/tax-settings", {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s),
    });
    setSaving(false);
    if (res.ok) { setSaved(s); toast("KDV ayarları kaydedildi."); }
    else toast("Kaydedilemedi, tekrar deneyin.", "error");
  }

  return (
    <section className="bg-white rounded-2xl border border-border p-5 md:p-6 flex flex-col gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-text">Genel KDV oranı</span>
          <CustomSelect ariaLabel="Genel KDV oranı" value={String(s.defaultVatRate)} options={options}
            onChange={(v) => setS((p) => ({ ...p, defaultVatRate: Number(v) }))} />
          <p className="text-xs text-text-light">Kendi oranı atanmamış tüm ürünlere uygulanır.</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-text">Kargo ve kapıda ödeme bedeli</span>
          <CustomSelect ariaLabel="Kargo ve kapıda ödeme bedeli KDV oranı" value={String(s.feeVatRate)} options={options}
            onChange={(v) => setS((p) => ({ ...p, feeVatRate: Number(v) }))} />
          <p className="text-xs text-text-light">Müşteriden alınan kargo ücreti ve kapıda ödeme hizmet bedeli.</p>
        </div>
      </div>
      <p className="text-xs text-text-light">
        Oran değişikliği yalnız yeni siparişlere uygulanır; verilmiş siparişler o günkü oranla kalır.
      </p>
      <div>
        <button type="button" onClick={save} disabled={!dirty || saving}
          className="px-5 py-2.5 rounded-lg bg-primary text-white text-sm font-semibold disabled:opacity-50 hover:bg-primary-hover transition-colors">
          {saving ? "Kaydediliyor…" : "Değişiklikleri kaydet"}
        </button>
      </div>
    </section>
  );
}
