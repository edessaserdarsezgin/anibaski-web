"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { fieldCls } from "@/components/address/AddressFields";

// Profilinde telefon olmayan müşteri ödemeden atılmasın: numarayı burada alıp profile yazar,
// sayfa yenilenince ödeme formu açılır. PATCH /api/profile ad + sabit hattı da ister (yoksa siler).
export default function PhoneRequiredForm({ fullName, landline }: { fullName: string; landline: string | null }) {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, phone, landline }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Telefon kaydedilemedi, tekrar deneyin.");
      setSaving(false);
      return;
    }
    router.refresh();
  }

  return (
    <div className="max-w-md mx-auto px-6 py-16">
      <h1 className="font-serif text-2xl text-text mb-2 text-balance">Cep telefonunuzu ekleyin</h1>
      <p className="text-text-light mb-6 text-pretty">
        Sipariş ve kargo bilgilerini WhatsApp ile gönderiyoruz. Numaranızı bir kez kaydedin, ödemeye devam edin.
      </p>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-text">Cep telefonu</span>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} required className={fieldCls}
            type="tel" inputMode="tel" autoComplete="tel" placeholder="05xx xxx xx xx" />
        </label>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={saving || !phone.trim()}
          className="px-8 py-3.5 bg-primary hover:bg-primary-hover disabled:opacity-60 text-white font-semibold rounded-full transition-colors">
          {saving ? "Kaydediliyor…" : "Kaydet ve ödemeye geç"}
        </button>
      </form>
    </div>
  );
}
