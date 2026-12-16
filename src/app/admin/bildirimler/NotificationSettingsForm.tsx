"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { NOTIFY_EVENTS, isEmailOnly, type NotifyEvent, type NotificationSettings } from "@/lib/notify/events";

const GROUPS: { audience: "customer" | "admin"; title: string }[] = [
  { audience: "customer", title: "Müşteriye giden bildirimler" },
  { audience: "admin", title: "Size giden bildirimler" },
];

export default function NotificationSettingsForm({ initial, adminEmail }: { initial: NotificationSettings; adminEmail: string | null }) {
  const { toast } = useToast();
  const [s, setS] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(s) !== JSON.stringify(saved);

  const toggle = (ev: NotifyEvent, ch: "email" | "whatsapp") =>
    setS((p) => ({ ...p, channels: { ...p.channels, [ev]: { ...p.channels[ev], [ch]: !p.channels[ev][ch] } } }));

  async function save() {
    setSaving(true);
    const res = await fetch("/api/admin/notification-settings", {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s),
    });
    setSaving(false);
    if (res.ok) { setSaved(s); toast("Bildirim ayarları kaydedildi."); }
    else toast("Kaydedilemedi, tekrar deneyin.", "error");
  }

  return (
    <div className="flex flex-col gap-6">
      {/* WhatsApp ana şalteri */}
      <section className={`rounded-2xl border p-5 md:p-6 ${s.whatsappEnabled ? "border-border bg-white" : "border-amber-200 bg-amber-50"}`}>
        <label className="flex items-start justify-between gap-4 cursor-pointer">
          <span>
            <span className="block font-serif text-lg text-text">WhatsApp bildirimleri</span>
            <span className="block mt-1 text-sm text-text-light">
              {s.whatsappEnabled
                ? "Açık: aşağıda WhatsApp işaretli olaylar WhatsApp'tan da gönderilir."
                : "Kapalı: hiçbir WhatsApp mesajı gönderilmez, yalnız e-posta gider. Aşağıdaki WhatsApp seçimleri saklanır; açtığınızda geri gelir."}
            </span>
          </span>
          <input
            type="checkbox" role="switch" checked={s.whatsappEnabled}
            onChange={() => setS((p) => ({ ...p, whatsappEnabled: !p.whatsappEnabled }))}
            className="mt-1 size-5 shrink-0 accent-primary"
            aria-label="WhatsApp bildirimlerini aç"
          />
        </label>
      </section>

      {GROUPS.map((g) => (
        <section key={g.audience} className="bg-white rounded-2xl border border-border">
          <div className="px-5 pt-5 md:px-6">
            <h2 className="font-serif text-lg text-text">{g.title}</h2>
            {g.audience === "admin" && (
              <p className="mt-1 text-sm text-text-light">
                E-posta adresi: {adminEmail ?? "tanımlı değil"} · WhatsApp: yönetici profilindeki telefon
              </p>
            )}
          </div>
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="border-b border-border text-text-light">
                <th scope="col" className="px-5 md:px-6 py-2 text-left font-semibold">Olay</th>
                <th scope="col" className="px-3 py-2 text-center font-semibold w-20">E-posta</th>
                <th scope="col" className="px-5 md:px-6 py-2 text-center font-semibold w-24">WhatsApp</th>
              </tr>
            </thead>
            <tbody>
              {(Object.keys(NOTIFY_EVENTS) as NotifyEvent[]).filter((ev) => NOTIFY_EVENTS[ev].audience === g.audience).map((ev) => {
                const meta = NOTIFY_EVENTS[ev];
                const c = s.channels[ev];
                const emailOnly = isEmailOnly(ev);
                const none = !c.email && !(s.whatsappEnabled && c.whatsapp && !emailOnly);
                return (
                  <tr key={ev} className="border-b border-border last:border-0">
                    <td className="px-5 md:px-6 py-3">
                      <span className="font-semibold text-text">{meta.label}</span>
                      {meta.hint && <span className="block text-xs text-text-light">{meta.hint}</span>}
                      {none && <span className="block text-xs font-semibold text-amber-700">Bu olayda hiçbir bildirim gitmez.</span>}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <input type="checkbox" checked={c.email} onChange={() => toggle(ev, "email")}
                        className="size-5 accent-primary" aria-label={`${meta.label}: e-posta`} />
                    </td>
                    <td className="px-5 md:px-6 py-3 text-center">
                      {emailOnly ? (
                        <span className="text-xs text-text-light">Yok</span>
                      ) : (
                        <input type="checkbox" checked={c.whatsapp} onChange={() => toggle(ev, "whatsapp")}
                          disabled={!s.whatsappEnabled}
                          className="size-5 accent-primary disabled:opacity-40" aria-label={`${meta.label}: WhatsApp`} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ))}

      <div className="sticky bottom-4 flex items-center gap-3">
        <button onClick={save} disabled={saving || !dirty}
          className="px-6 py-3 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-sm font-semibold rounded-full transition-colors shadow-md">
          {saving ? "Kaydediliyor…" : "Ayarları kaydet"}
        </button>
        {dirty && !saving && <span className="text-sm text-text-light">Kaydedilmemiş değişiklik var.</span>}
      </div>
    </div>
  );
}
