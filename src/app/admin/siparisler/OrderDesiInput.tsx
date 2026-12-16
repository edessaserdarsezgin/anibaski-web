"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/ToastProvider";
import { parseManualDesi } from "@/lib/shipping/desi";

// Elle kargo desisi (toplam). Doluysa Navlungo Excel/API'de ürün ölçüsünden hesaplananın yerine geçer.
export default function OrderDesiInput({ orderId, manualDesi }: { orderId: string; manualDesi: number | null }) {
  const initial = manualDesi != null ? manualDesi.toLocaleString("tr-TR") : "";
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const router = useRouter();

  const parsed = parseManualDesi(value);
  const dirty = value.trim() !== initial;

  async function save(next: string) {
    setSaving(true);
    const res = await fetch(`/api/admin/orders/${orderId}/desi`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ desi: next.trim() || null }),
    });
    setSaving(false);
    if (res.ok) {
      toast(next.trim() ? "Desi kaydedildi." : "Elle desi kaldırıldı.");
      router.refresh();
    } else {
      const body = await res.json().catch(() => null);
      toast(body?.error ?? "Desi kaydedilemedi.", "error");
    }
  }

  return (
    <div className="mt-1.5 flex items-center gap-1.5">
      <label htmlFor={`desi-${orderId}`} className="text-xs text-text-light whitespace-nowrap">Elle desi</label>
      <input
        id={`desi-${orderId}`}
        inputMode="decimal"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && dirty && parsed !== undefined) save(value); }}
        placeholder="ör. 2,5"
        aria-invalid={parsed === undefined}
        className={`w-16 text-xs px-2 py-1 rounded-lg border bg-white text-text outline-none transition-colors ${parsed === undefined ? "border-red-400" : "border-border focus:border-primary"}`}
      />
      {dirty ? (
        <button onClick={() => save(value)} disabled={saving || parsed === undefined}
          className="text-xs px-2.5 py-1 bg-primary text-white rounded-lg font-semibold disabled:opacity-40 hover:bg-primary-hover transition-colors">
          {saving ? "…" : "Kaydet"}
        </button>
      ) : manualDesi != null && (
        <button onClick={() => { setValue(""); save(""); }} disabled={saving}
          className="text-xs text-text-light hover:text-text font-semibold">Kaldır</button>
      )}
    </div>
  );
}
