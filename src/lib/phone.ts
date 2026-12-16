/**
 * Telefonu kanonik forma indirger: yalnız rakamlar, son 10 hane.
 * Tekillik karşılaştırması için tek kaynak. SQL karşılığı:
 *   right(regexp_replace(phone, '\D', '', 'g'), 10)
 * Örnek: "05302751765", "+90 530 275 17 65", "5302751765" → "5302751765"
 */
export function normalizePhone(raw: string | null | undefined): string {
  return (raw ?? "").replace(/\D/g, "").slice(-10);
}

/**
 * Saklama biçimi: "0" + 10 hane, boşluksuz ("05301234567"). Geçersizse null.
 * mobile=true → yalnız cep (5xx). DB'deki normalize_phone() tetikleyicisi aynı kuralı uygular.
 */
export function toStoredPhone(raw: string | null | undefined, { mobile = false } = {}): string | null {
  const d = (raw ?? "").replace(/\D/g, "");
  // 10 hane, ya da başında 0 / 90 olan 11 / 12 hane kabul; daha uzunu yanlış yazımdır
  const ten = d.length === 10 ? d
    : d.length === 11 && d.startsWith("0") ? d.slice(1)
    : d.length === 12 && d.startsWith("90") ? d.slice(2)
    : null;
  if (!ten || ten.startsWith("0")) return null;
  if (mobile && !ten.startsWith("5")) return null;
  return "0" + ten;
}

/** Gösterim: "0530 123 45 67". Tanınmayan biçim olduğu gibi döner. */
export function displayPhone(raw: string | null | undefined): string {
  const s = toStoredPhone(raw);
  if (!s) return raw ?? "";
  return `${s.slice(0, 4)} ${s.slice(4, 7)} ${s.slice(7, 9)} ${s.slice(9)}`;
}

export const MOBILE_PHONE_ERROR = "Geçerli bir cep telefonu girin (05xx xxx xx xx).";
export const PHONE_ERROR = "Geçerli bir telefon numarası girin (0xxx xxx xx xx).";

/** WhatsApp sohbet linki (wa.me). İsteğe bağlı hazır mesaj metni. */
export function waLink(num: string, text?: string): string {
  const d = num.replace(/\D/g, "");
  const intl = d.startsWith("90") ? d : d.startsWith("0") ? "9" + d : "90" + d;
  return `https://wa.me/${intl}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** Cep numarası mı (5xx ile başlayan 10 hane)? */
export function isMobilePhone(raw: string | null | undefined): boolean {
  return /^5\d{9}$/.test(normalizePhone(raw));
}

/**
 * Siparişte gösterilecek/kullanılacak iletişim telefonu. Önce adresteki numara (teslim alacak
 * kişi); o cep değilse (adres formu sabit hattı kabul ediyor) üyenin profilindeki cep (profilde
 * cep zorunlu). İkisi de cep değilse adresteki, o da yoksa profildeki döner.
 */
export function contactPhone(addressPhone: string | null | undefined, profilePhone: string | null | undefined): string {
  if (isMobilePhone(addressPhone)) return addressPhone ?? "";
  if (isMobilePhone(profilePhone)) return profilePhone ?? "";
  return addressPhone || profilePhone || "";
}
