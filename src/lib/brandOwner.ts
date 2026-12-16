import type { CompanyInfo } from "@/lib/company";

/** AnıBaskı markasının hangi işletmeye ait olduğunu söyleyen tek cümle (footer + sözleşmeler).
 *  Saf fonksiyon: istemci bileşenlerindeki sözleşme metinleri de kullanır. */
export function brandOwnerLine(info: Pick<CompanyInfo, "name" | "web">): string {
  const site = info.web.replace(/^www\./, "") || "anibaski.com";
  return `AnıBaskı markası ve ${site} internet sitesi ${info.name} işletmesine aittir.`;
}
