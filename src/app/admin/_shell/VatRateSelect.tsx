"use client";

// KDV oranı seçici (kategori + ürün formları). Boş değer = üstten al (kategori / genel oran).
import CustomSelect from "@/components/ui/CustomSelect";
import { VAT_RATE_OPTIONS } from "@/lib/vat";

export default function VatRateSelect({ value, onChange, inheritLabel, className }: {
  value: string; onChange: (v: string) => void; inheritLabel: string; className?: string;
}) {
  return (
    <CustomSelect
      ariaLabel="KDV oranı"
      value={value}
      onChange={onChange}
      className={className}
      options={[{ value: "", label: inheritLabel }, ...VAT_RATE_OPTIONS.map((r) => ({ value: String(r), label: `KDV %${r}` }))]}
    />
  );
}

/** DB değeri (null / sayı / "20.00") → seçici değeri ("" / "20"). */
export const vatToField = (v: number | string | null | undefined) => (v == null ? "" : String(Number(v)));
