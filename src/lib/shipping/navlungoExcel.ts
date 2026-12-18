// Navlungo adres defteri şablonu ("Domestic-recipient-locations") — Üyeler sayfasından seçili üyelerin adresleri.
// Toplu gönderi şablonu artık genel Excel şablonlarından biri (Admin › Excel Şablonları, src/lib/export).
import { cityNameFromCode } from "./cities";
import { normalizePhone } from "@/lib/phone";
import { buildXlsx, type Cell } from "@/lib/export/xlsx";

export type { Cell };

// ─── Adres defteri şablonu ("Domestic-recipient-locations") ─────────────
// Navlungo'da gönderi açarken alıcı kayıtlı adreslerden seçilir; yeni alıcılar önce bununla yüklenir.

export const NAVLUNGO_ADDRESS_HEADERS = [
  "Alıcı Adı", "Alıcı Telefonu Ülke Kodu", "Alıcı Telefonu", "Alıcı E-Postası",
  "Alıcı Ülkesi", "Alıcı İli", "Alıcı İlçesi", "Alıcı Adresi",
] as const;

/** "altındağ" → "Altındağ", "KEÇİÖREN" → "Keçiören" (Türkçe harf kurallarıyla). */
export function trTitle(s: string): string {
  return s.trim().toLocaleLowerCase("tr-TR").split(/\s+/)
    .map((w) => w.charAt(0).toLocaleUpperCase("tr-TR") + w.slice(1)).join(" ");
}

export type AddressInput = { fullName: string; phone: string; address: string; city: string; district: string; city_code: string | null };

export function navlungoAddressRow(a: AddressInput, email: string | null): { cells: Cell[]; warnings: string[] } {
  const phone = normalizePhone(a.phone);
  const warnings: string[] = [];
  if (!/^5\d{9}$/.test(phone)) warnings.push(a.phone?.trim() ? `Telefon cep numarası değil: "${a.phone}"` : "Telefon yok");
  if (!a.district?.trim()) warnings.push("İlçe yok");
  return {
    cells: [
      a.fullName.trim(), "+90", phone, email ?? "", "Türkiye",
      cityNameFromCode(a.city_code) ?? trTitle(a.city), trTitle(a.district), a.address.trim(),
    ],
    warnings,
  };
}

/** Aynı alıcı + adres birden çok kayıtta olabilir → Excel'e tek satır yazmak için anahtar. */
export function addressKey(a: AddressInput): string {
  return [a.fullName, normalizePhone(a.phone), a.address, a.district].map((x) => (x ?? "").trim().toLocaleLowerCase("tr-TR")).join("|");
}

/** Adres şablonu düzeninde .xlsx (sayfa "Locations", 1. satır başlık, veri 2. satırdan). */
export function buildNavlungoAddressXlsx(rows: Cell[][]): Promise<Uint8Array> {
  return buildXlsx("Locations", [[...NAVLUNGO_ADDRESS_HEADERS], ...rows]);
}
