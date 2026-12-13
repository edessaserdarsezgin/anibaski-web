"use client";

import { useEffect, useState } from "react";

type Form = { signupCredits: number; orderThreshold: number; orderCreditStep: number; orderCreditMax: number; expiryDays: number; dailyAiLimit: number; aiEnabled: boolean };

export default function AiKrediPage() {
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/studio-settings").then((r) => r.json()).then((d) =>
      setForm({
        signupCredits: d.trial_credits ?? 1, orderThreshold: Number(d.order_threshold),
        orderCreditStep: Number(d.order_credit_step ?? 250), orderCreditMax: d.order_credit_max ?? 10,
        expiryDays: d.expiry_days, dailyAiLimit: d.daily_ai_limit ?? 5, aiEnabled: d.ai_enabled !== false,
      }));
  }, []);

  async function save() {
    if (!form) return;
    setSaving(true); setMsg(null);
    const res = await fetch("/api/admin/studio-settings", {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
    });
    setSaving(false);
    setMsg(res.ok ? "Kaydedildi ✓" : "Hata oluştu");
  }

  if (!form) return <div className="text-secondary">Yükleniyor...</div>;

  const fields: { key: Exclude<keyof Form, "aiEnabled">; label: string; hint: string }[] = [
    { key: "signupCredits", label: "Yeni üye kredisi", hint: "Üye olana bir kez verilir" },
    { key: "orderThreshold", label: "İlk kademe (₺)", hint: "Bu tutardaki siparişe 1 kredi (kargo hariç, indirim sonrası)" },
    { key: "orderCreditStep", label: "Kademe aralığı (₺)", hint: "İlk kademeden sonra her bu kadar ₺ için +1 kredi" },
    { key: "orderCreditMax", label: "Sipariş başına en fazla kredi", hint: "Tek siparişten kazanılabilecek üst sınır" },
    { key: "expiryDays", label: "Kredi geçerlilik süresi (gün)", hint: "Kullanılmayan kredi bu süre sonunda silinir" },
    { key: "dailyAiLimit", label: "Günlük AI işlem sınırı", hint: "Kredi olsa bile günde en fazla bu kadar AI işlemi" },
  ];

  return (
    <div className="max-w-xl">
      <h1 className="font-serif text-2xl text-text mb-2">Kredi Ayarları</h1>
      <p className="text-sm text-secondary mb-6">1 kredi = 1 AI işlemi ya da bir 10x15 baskı.</p>
      <div className="flex flex-col gap-5">
        <label className="flex items-start gap-3 bg-white border border-border rounded-xl px-4 py-3 cursor-pointer">
          <input
            type="checkbox" checked={form.aiEnabled}
            onChange={(e) => setForm({ ...form, aiEnabled: e.target.checked })}
            className="mt-1 w-4 h-4 accent-primary"
          />
          <span className="flex flex-col gap-0.5">
            <span className="font-semibold text-text">AI Stüdyo açık</span>
            <span className="text-xs text-secondary">Kapalıyken menü linki, /studyo sayfası, rehber ve SSS&apos;teki AI bölümleri gizlenir, AI işlemleri durur. Krediler 10x15 baskıda kullanılmaya devam eder.</span>
          </span>
        </label>
        {fields.map((f) => (
          <label key={f.key} className="flex flex-col gap-1">
            <span className="font-semibold text-text">{f.label}</span>
            <input
              type="number" value={form[f.key]}
              onChange={(e) => setForm({ ...form, [f.key]: Number(e.target.value) })}
              className="border border-border rounded-xl px-4 py-2.5"
            />
            <span className="text-xs text-secondary">{f.hint}</span>
          </label>
        ))}
        <button onClick={save} disabled={saving}
          className="py-3 bg-primary hover:bg-primary-hover text-white font-semibold rounded-full disabled:opacity-50">
          {saving ? "Kaydediliyor..." : "Kaydet"}
        </button>
        {msg && <p className="text-sm text-center text-secondary">{msg}</p>}
      </div>
    </div>
  );
}
