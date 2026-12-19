// Fatura takibi — saf mantık (DB yok). Fatura "kesildi" = orders.invoice_date dolu; numara isteğe bağlı.
// Entegratör portalının "kesilen faturalar" Excel'i: admin sipariş kodu ve fatura no sütununu seçer,
// satırlar sipariş koduyla (id'nin ilk 8 hex karakteri = makbuz no) siparişlere eşlenir.

export const INVOICE_NUMBER_MAX = 40;

/** Elle girilen fatura no: boş → null (kaldır), geçersiz → undefined. */
export function parseInvoiceNumber(v: unknown): string | null | undefined {
  if (v === null || v === undefined) return null;
  if (typeof v !== "string") return undefined;
  const s = v.trim();
  if (!s) return null;
  return s.length <= INVOICE_NUMBER_MAX ? s : undefined;
}

/** Hücredeki olası sipariş kodları (8 hex karakter; "#ABCD1234", "Sipariş ABCD1234" gibi). */
export function orderCodesIn(cell: string): string[] {
  const out: string[] = [];
  for (const m of cell.toUpperCase().matchAll(/(?<![0-9A-F])[0-9A-F]{8}(?![0-9A-F])/g)) out.push(m[0]);
  return out;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Fatura tarihi hücresi → "YYYY-MM-DD" (Excel seri günü, 31.12.2026, 31/12/2026, 2026-12-31; saat kısmı atılır). */
export function parseInvoiceDate(cell: string): string | null {
  const s = cell.trim();
  if (!s) return null;
  let y: number, mo: number, d: number;
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^(\d{5})(\.\d+)?$/))) {
    // Excel seri günü (1900 sistemi): 25569 = 1970-01-01
    const dt = new Date((Number(m[1]) - 25569) * 86400000);
    y = dt.getUTCFullYear(); mo = dt.getUTCMonth() + 1; d = dt.getUTCDate();
  } else if ((m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/))) {
    d = Number(m[1]); mo = Number(m[2]); y = Number(m[3]);
  } else if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) {
    y = Number(m[1]); mo = Number(m[2]); d = Number(m[3]);
  } else return null;
  const check = new Date(Date.UTC(y, mo - 1, d));
  if (y < 2000 || y > 2100 || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

export type InvoiceColumns = {
  /** Sıfırdan sütun indeksleri */
  orderCol: number;
  numberCol: number;
  dateCol: number | null;
  /** Veri bu satırdan başlar (sıfırdan; başlık satırları atlanır). */
  startRow: number;
};

export type InvoiceOrder = { id: string; invoiceNumber: string | null; invoiceDate: string | null };

export type InvoiceMatch = { orderId: string; ref: string; number: string; date: string | null };
export type InvoiceImportResult = {
  /** Yazılacaklar */
  matches: InvoiceMatch[];
  /** Zaten aynı numarayla kayıtlı */
  same: number;
  /** Siparişte başka numara var — üzerine yazılmaz */
  conflicts: { ref: string; current: string; incoming: string }[];
  /** Sipariş bulunamadı / kod okunamadı / numara boş (Excel satır no 1'den) */
  unmatched: { row: number; code: string; reason: string }[];
};

export function matchInvoiceRows(rows: string[][], cols: InvoiceColumns, orders: InvoiceOrder[]): InvoiceImportResult {
  const byRef = new Map<string, InvoiceOrder>();
  for (const o of orders) byRef.set(o.id.replace(/-/g, "").slice(0, 8).toUpperCase(), o);

  const res: InvoiceImportResult = { matches: [], same: 0, conflicts: [], unmatched: [] };
  const seen = new Set<string>();
  for (let r = cols.startRow; r < rows.length; r++) {
    const row = rows[r] ?? [];
    const codeCell = (row[cols.orderCol] ?? "").trim();
    const number = (row[cols.numberCol] ?? "").trim();
    if (!codeCell && !number) continue; // boş satır
    const order = orderCodesIn(codeCell).map((c) => byRef.get(c)).find(Boolean);
    if (!order) { res.unmatched.push({ row: r + 1, code: codeCell, reason: codeCell ? "sipariş bulunamadı" : "sipariş kodu boş" }); continue; }
    const ref = order.id.replace(/-/g, "").slice(0, 8).toUpperCase();
    if (!number || number.length > INVOICE_NUMBER_MAX) { res.unmatched.push({ row: r + 1, code: ref, reason: "fatura no boş ya da geçersiz" }); continue; }
    if (seen.has(order.id)) continue; // aynı siparişe ikinci satır (kalem başına satırlı liste)
    seen.add(order.id);
    if (order.invoiceNumber === number) { res.same++; continue; }
    if (order.invoiceNumber) { res.conflicts.push({ ref, current: order.invoiceNumber, incoming: number }); continue; }
    // Excel'de tarih yoksa önceden (numarasız) işaretlenmiş tarih korunur
    const date = (cols.dateCol != null ? parseInvoiceDate(row[cols.dateCol] ?? "") : null) ?? order.invoiceDate;
    res.matches.push({ orderId: order.id, ref, number, date });
  }
  return res;
}

/** Fatura kesilmesi beklenen sipariş: iptal/iptal talebi değil ve faturası işaretlenmemiş. */
export function needsInvoice(o: { status: string; invoiceDate: string | null }): boolean {
  return !o.invoiceDate && o.status !== "CANCELLED" && o.status !== "CANCEL_REQUESTED";
}

/** Bugünün İstanbul tarihi "YYYY-MM-DD" (elle işaretlemede fatura tarihi). */
export function istanbulDate(at: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}
