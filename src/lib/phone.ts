/**
 * Telefonu kanonik forma indirger: yalnız rakamlar, son 10 hane.
 * Tekillik karşılaştırması için tek kaynak. SQL karşılığı:
 *   right(regexp_replace(phone, '\D', '', 'g'), 10)
 * Örnek: "05302751765", "+90 530 275 17 65", "5302751765" → "5302751765"
 */
export function normalizePhone(raw: string | null | undefined): string {
  return (raw ?? "").replace(/\D/g, "").slice(-10);
}

/** WhatsApp sohbet linki (wa.me). İsteğe bağlı hazır mesaj metni. */
export function waLink(num: string, text?: string): string {
  const d = num.replace(/\D/g, "");
  const intl = d.startsWith("90") ? d : d.startsWith("0") ? "9" + d : "90" + d;
  return `https://wa.me/${intl}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
