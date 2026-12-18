// Excel şablonu: tanım, doğrulama ve siparişlerden satır üretimi (saf).
import { FIELD_MAP, SHIPMENT_FIELDS, type ExportOrder } from "./fields";
import type { Cell } from "./xlsx";

export const TEMPLATE_KINDS = { invoice: "Fatura", shipping: "Kargo", other: "Diğer" } as const;
export type TemplateKind = keyof typeof TEMPLATE_KINDS;
export type RowMode = "order" | "line";

/** source: alan anahtarı ya da "text" (sabit metin; {alan} yer tutucuları doldurulur). */
export type TemplateColumn = { header: string; extra: string[]; source: string; text?: string; map?: { from: string; to: string }[] };
export type ExportTemplate = {
  id?: string; name: string; kind: TemplateKind; sheetName: string; rowMode: RowMode; extraRows: number;
  columns: TemplateColumn[]; isActive: boolean;
};

const MAX_COLUMNS = 100;

/** Admin girişini doğrular ve temizler; hata mesajı ya da şablon döner. */
export function normalizeTemplate(raw: unknown): ExportTemplate | string {
  const b = (raw ?? {}) as Record<string, unknown>;
  const name = String(b.name ?? "").trim();
  if (!name || name.length > 80) return "Şablon adı 1–80 karakter olmalı.";
  const kind = String(b.kind) as TemplateKind;
  if (!(kind in TEMPLATE_KINDS)) return "Şablon türü geçersiz.";
  const sheetName = String(b.sheetName ?? "").trim() || "Sayfa1";
  if (sheetName.length > 31 || /[\\/?*[\]:]/.test(sheetName)) return "Sayfa adı en çok 31 karakter olmalı ve \\ / ? * [ ] : içermemeli.";
  const rowMode: RowMode = b.rowMode === "line" ? "line" : "order";
  const extraRows = Math.trunc(Number(b.extraRows ?? 0));
  if (!(extraRows >= 0 && extraRows <= 5)) return "Başlık altı sabit satır sayısı 0–5 olmalı.";
  if (!Array.isArray(b.columns) || b.columns.length === 0) return "En az bir sütun ekleyin.";
  if (b.columns.length > MAX_COLUMNS) return `En çok ${MAX_COLUMNS} sütun olabilir.`;
  const columns: TemplateColumn[] = [];
  for (const [i, c] of (b.columns as Record<string, unknown>[]).entries()) {
    const source = String(c?.source ?? "");
    if (source !== "text" && !FIELD_MAP.has(source)) return `${i + 1}. sütunun kaynağı seçilmemiş.`;
    const extra = Array.isArray(c?.extra) ? (c.extra as unknown[]).slice(0, extraRows).map((x) => String(x ?? "")) : [];
    while (extra.length < extraRows) extra.push("");
    const map = Array.isArray(c?.map)
      ? (c.map as Record<string, unknown>[]).map((m) => ({ from: String(m?.from ?? "").trim(), to: String(m?.to ?? "") })).filter((m) => m.from)
      : [];
    columns.push({
      header: String(c?.header ?? "").slice(0, 200), extra, source,
      ...(source === "text" ? { text: String(c?.text ?? "").slice(0, 500) } : {}),
      ...(map.length ? { map } : {}),
    });
  }
  return { name, kind, sheetName, rowMode, extraRows, columns, isActive: b.isActive !== false };
}

/**
 * Sabit/eşlenmiş metin kısa bir sayıysa sayı olarak yazılır (Navlungo "2", "10" gibi kodlar).
 * Başında 0 olan ya da 10 karakterden uzun olanlar (telefon, kimlik no) metin kalır.
 */
function autoNumber(v: string): Cell {
  return /^(0|[1-9]\d{0,8})([.,]\d+)?$/.test(v) && v.length <= 10 ? Number(v.replace(",", ".")) : v;
}

const fill = (text: string, get: (k: string) => Cell) =>
  text.replace(/\{([a-zA-Z0-9.]+)\}/g, (m, k) => (FIELD_MAP.has(k) ? String(get(k) ?? "") : m));

export type RenderResult = { rows: Cell[][]; warnings: { ref: string; messages: string[] }[] };

/** Başlık + sabit satırlar + her sipariş (satır modunda her kalem) için bir satır. */
export function renderTemplate(t: ExportTemplate, orders: ExportOrder[]): RenderResult {
  const head: Cell[][] = [t.columns.map((c) => c.header)];
  for (let i = 0; i < t.extraRows; i++) head.push(t.columns.map((c) => c.extra[i] ?? ""));
  const usesShipment = t.columns.some((c) => SHIPMENT_FIELDS.has(c.source) || (c.source === "text" && [...SHIPMENT_FIELDS].some((k) => c.text?.includes(`{${k}}`))));
  const usesPhone = t.columns.some((c) => c.source === "phone10" || c.source === "phone");

  const rows: Cell[][] = [];
  const warnings: RenderResult["warnings"] = [];
  for (const o of orders) {
    const lines = t.rowMode === "line" ? o.vat.lines : [null];
    for (const line of lines) {
      const get = (k: string) => FIELD_MAP.get(k)!.get({ o, line });
      rows.push(t.columns.map((c) => {
        let v: Cell = c.source === "text" ? fill(c.text ?? "", get) : get(c.source);
        const hit = c.map?.find((m) => m.from === String(v ?? ""));
        if (hit) v = hit.to;
        return typeof v === "string" && (c.source === "text" || hit) ? autoNumber(v) : v;
      }));
    }
    const messages = [
      ...(usesShipment ? o.shipmentMissing : []),
      ...(usesPhone && !o.phoneIsMobile && (o.phone10 || !usesShipment) ? [o.phone10 ? `Telefon cep numarası değil: "${o.phone10}"` : "Telefon yok"] : []),
      ...(t.rowMode === "line" && o.vat.lines.length === 0 ? ["Faturalanacak kalem yok (tutar 0)"] : []),
    ];
    if (messages.length) warnings.push({ ref: o.ref, messages });
  }
  return { rows: [...head, ...rows], warnings };
}
