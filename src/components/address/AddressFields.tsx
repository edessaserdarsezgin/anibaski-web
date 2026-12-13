"use client";

import type { Dispatch, ReactNode, SetStateAction } from "react";
import CitySelect from "@/components/ui/CitySelect";
import DistrictSelect from "@/components/ui/DistrictSelect";
import { normalizeDistrict } from "@/lib/shipping/districts";

// Ödeme ve profil adres defterinin ortak alanları.
// text-base (16px): iOS Safari 16px altı alanlara odaklanınca sayfayı yakınlaştırır.
export const fieldCls =
  "w-full px-4 py-3 rounded-lg border border-border bg-bg text-base text-text outline-none focus:border-primary transition-colors";

export type AddressForm = {
  title: string; fullName: string; phone: string; address: string;
  city: string; district: string; zip: string; cityCode: string;
};

export const emptyAddressForm: AddressForm = {
  title: "", fullName: "", phone: "", address: "", city: "", district: "", zip: "", cityCode: "",
};

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-text">
        {label}
        {hint && <span className="font-normal text-text-light"> ({hint})</span>}
      </span>
      {children}
    </label>
  );
}

export default function AddressFields({
  form,
  setForm,
  required = true,
}: {
  form: AddressForm;
  setForm: Dispatch<SetStateAction<AddressForm>>;
  /** Ödemede alanlar dış sipariş <form>'unun içinde: native required siparişi bloklamasın, kendi doğrulaması var. */
  required?: boolean;
}) {
  const set = (key: keyof AddressForm) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <div className="flex flex-col gap-4">
      <Field label="Adres başlığı">
        <input value={form.title} onChange={set("title")} required={required} className={fieldCls}
          placeholder="Ev, İş…" autoComplete="off" />
      </Field>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Ad Soyad">
          <input value={form.fullName} onChange={set("fullName")} required={required} className={fieldCls}
            autoComplete="name" />
        </Field>
        <Field label="Cep telefonu">
          <input value={form.phone} onChange={set("phone")} required={required} className={fieldCls}
            type="tel" inputMode="tel" autoComplete="tel" placeholder="05xx xxx xx xx" />
        </Field>
        {/* İl/ilçe özel açılır menü (button): label sarmalamaz, kendi aria-label'ı var */}
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-text" aria-hidden>İl</span>
          <CitySelect city={form.city} cityCode={form.cityCode}
            onChange={(next) => setForm((f) => ({
              ...f, ...next,
              // İl değişince eski ilçe yeni ilde yoksa temizlenir (Keçiören İstanbul adresinde kalmasın).
              district: normalizeDistrict(next.cityCode, f.district) ?? "",
            }))} />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-text" aria-hidden>İlçe</span>
          <DistrictSelect cityCode={form.cityCode} district={form.district}
            onChange={(district) => setForm((f) => ({ ...f, district }))} />
        </div>
      </div>
      <Field label="Açık adres">
        <textarea value={form.address} onChange={set("address")} required={required} rows={2}
          className={fieldCls + " resize-none"} autoComplete="street-address"
          placeholder="Mahalle, cadde, sokak, bina no, daire no" />
      </Field>
      <Field label="Posta kodu" hint="isteğe bağlı">
        <input value={form.zip} onChange={set("zip")} className={fieldCls}
          inputMode="numeric" autoComplete="postal-code" />
      </Field>
    </div>
  );
}
