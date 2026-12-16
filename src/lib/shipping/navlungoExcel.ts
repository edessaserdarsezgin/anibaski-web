// Navlungo "Domestic Excel Taslak" toplu gönderi şablonu — API gelene kadar elle yükleme yolu.
//
// Satırı mevcut buildShipmentRequest kurar (desi, koli adedi, resmî il adı, kapıda ödeme):
// API'ye geçildiğinde Excel ile API aynı veriyi üretir. Eksik veri sessizce doldurulmaz;
// satır yine yazılır ama ilgili hücre boş kalır ve uyarı döner (ör. ürün ölçüsü yoksa ve
// siparişe elle desi girilmemişse Desi boş).
import JSZip from "jszip";
import { buildShipmentRequest, type BuildInput } from "./carrier/request";
import { cityNameFromCode } from "./cities";
import { normalizePhone } from "@/lib/phone";

/** Şablonun 1. satırı — sıra ve yazım Navlungo'nunkiyle birebir. */
export const NAVLUNGO_HEADERS = [
  "Referans ID", "Müşteri Adı", "Müşteri Email Adresi", "Müşteri Telefonu", "Müşteri Adresi",
  "Müşteri İli", "Müşteri İlçesi", "Desi", "Paket Sayısı", "Hizmet Türü", "Taşıyıcı",
  "Ödeme Türü", "Kapıda Ödeme Bedeli", "Not",
] as const;

/** Şablonun 2. satırı ("Bu satırı silmeyiniz") — Navlungo bu satırı atlıyor, aynen korunur. */
const HINT_ROW = [
  "Bu satırı silmeyiniz", "", "", "Telefon formatı 5XXXXXXXXX", "", "", "", "", "",
  "Hizmet türü: aynı gün için 1, standart teslimat 2, iade için 3 giriniz",
  "Otomatik veya Kapsam Alanına Göre göre için 1, Sürat Kargo için 9, Hepsijet için 10, Kolay Gelsin için 11, Scotty için 12, Aras Kargo için 13, PTT Kargo için 14,HepsijetXl için 16, Yurtiçi Kargo için 18 , İstanbul Route34 için 19 , Turkish Cargo için 20 giriniz",
  "Ödeme türü: peşin ise 0, kapıda nakit ise 1, kapıda kredi kartı ise 2 giriniz.", "", "",
];

export const NAVLUNGO_SERVICE_STANDARD = 2;
/** Çalışılan taşıyıcı: hepsiJET (Navlungo kodu 10). */
export const NAVLUNGO_CARRIER_HEPSIJET = 10;
/** Kapıda ödeme: 1 = nakit. */
export const NAVLUNGO_COD_CASH = 1;

export type Cell = string | number | null;
export type NavlungoRow = { ref: string; cells: Cell[]; warnings: string[] };

const isMobile = (raw: string | null | undefined) => /^5\d{9}$/.test(normalizePhone(raw));

/**
 * Kargoda kullanılacak telefon. Önce adresteki (teslim alacak kişinin) numarası; o cep değilse
 * (adres formu sabit hattı kabul ediyor) üyenin profilindeki cep numarası. İkisi de cep değilse
 * adresteki döner, satır uyarıyla işaretlenir.
 */
export function recipientPhone(addressPhone: string | null | undefined, profilePhone: string | null | undefined): string {
  if (isMobile(addressPhone)) return addressPhone ?? "";
  if (isMobile(profilePhone)) return profilePhone ?? "";
  return addressPhone ?? "";
}

export function orderRef(id: string): string {
  return id.replace(/-/g, "").slice(0, 8).toUpperCase();
}

/** Tek siparişin satırı. Eksik veri satırı engellemez; uyarı olarak döner. */
export function navlungoRow(input: BuildInput, email: string | null): NavlungoRow {
  const ref = orderRef(input.order.id);
  const built = buildShipmentRequest(input);
  const warnings = built.ok ? [] : [...built.missing];

  const phone = normalizePhone(input.address.phone);
  if (input.address.phone?.trim() && !/^5\d{9}$/.test(phone)) warnings.push(`Telefon cep numarası değil: "${input.address.phone}"`);

  const r = built.ok ? built.request : null;
  const cod = input.order.paymentMethod === "cod";
  const cells: Cell[] = [
    ref,
    r?.receiver.name ?? input.address.fullName.trim(),
    email ?? "",
    phone,
    r?.receiver.address ?? input.address.address.trim(),
    r?.receiver.cityName ?? cityNameFromCode(input.address.city_code) ?? input.address.city.trim(),
    r?.receiver.townName ?? input.address.district.trim(),
    r ? r.parcel.desi : null, // ölçü eksik ve elle desi girilmemişse boş: yanlış desiyle gönderi açılmasın
    r ? r.parcel.pieceCount : null,
    NAVLUNGO_SERVICE_STANDARD,
    NAVLUNGO_CARRIER_HEPSIJET,
    cod ? NAVLUNGO_COD_CASH : 0,
    cod ? input.order.total : null,
    `AnıBaskı sipariş #${ref}`,
  ];
  return { ref, cells, warnings };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/[\r\n]+/g, " ");
const COLS = "ABCDEFGHIJKLMN";

function rowXml(n: number, cells: Cell[]): string {
  const cs = cells.map((v, i) => {
    const ref = `${COLS[i]}${n}`;
    if (v === null || v === "") return "";
    if (typeof v === "number") return `<c r="${ref}"><v>${v}</v></c>`;
    return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  }).join("");
  return `<row r="${n}">${cs}</row>`;
}

/** Tek sayfalık .xlsx (satırlar başlık dahil, 1. satırdan itibaren). */
async function buildXlsx(sheetName: string, rows: Cell[][]): Promise<Uint8Array> {
  const sheetRows = rows.map((r, i) => rowXml(i + 1, r)).join("");
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file("xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${esc(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`);
  zip.file("xl/worksheets/sheet1.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`);
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

/** Gönderi şablonu düzeninde .xlsx (sayfa "Posts", 1. satır başlık, 2. satır açıklama, veri 3. satırdan). */
export function buildNavlungoXlsx(rows: Cell[][]): Promise<Uint8Array> {
  return buildXlsx("Posts", [[...NAVLUNGO_HEADERS], HINT_ROW, ...rows]);
}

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
