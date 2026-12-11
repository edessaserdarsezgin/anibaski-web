import Script from "next/script";

/**
 * Umami ziyaret istatistiği — çerezsiz, isimsiz (KVKK: çerez onayı gerektirmez).
 * Panel: istatistik.serdarsezgin.com (VPS'teki ortak Umami, "AnıBaskı" sitesi).
 *
 * data-domains: yalnız canlı alan adında sayar → yerel/önizleme ziyaretleri karışmaz.
 * Yalnız (shop) layout'unda kullanılır → admin gezintisi sayılmaz.
 * Tıklama ölçümü: öğeye data-umami-event="ad" eklemek yeterli.
 */
export default function Analytics() {
  return (
    <Script
      src="https://istatistik.serdarsezgin.com/script.js"
      data-website-id="3b1123c0-0ce5-4803-8f88-4c28df0be107"
      data-domains="anibaski.com,www.anibaski.com"
      strategy="afterInteractive"
    />
  );
}
