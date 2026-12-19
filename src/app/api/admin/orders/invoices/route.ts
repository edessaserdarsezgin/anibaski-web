import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { readXlsxHead } from "@/lib/export/xlsx";
import { istanbulDate, matchInvoiceRows, type InvoiceColumns } from "@/lib/invoices";

const MAX_ROWS = 5000;

// Entegratör portalının "kesilen faturalar" Excel'i (dosya saklanmaz). Üç adım, aynı dosya her seferinde gönderilir:
//  1) yalnız file → ilk satırlar (sütun seçimi için)
//  2) file + columns → eşleşme önizlemesi (yazılmaz)
//  3) file + columns + apply=1 → eşleşenlere fatura no + tarih yazılır
export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Dosya seçin." }, { status: 400 });
  if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: "Dosya 5 MB'tan büyük olamaz." }, { status: 400 });
  if (!/\.xlsx$/i.test(file.name)) return NextResponse.json({ error: "Yalnız .xlsx dosyası okunabilir (eski .xls değil). Portalda Excel (.xlsx) olarak indirin." }, { status: 400 });

  let rows: string[][];
  try {
    rows = (await readXlsxHead(await file.arrayBuffer(), MAX_ROWS)).rows;
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message || "Excel okunamadı." }, { status: 400 });
  }

  const colsRaw = form?.get("columns");
  if (typeof colsRaw !== "string") return NextResponse.json({ head: rows.slice(0, 8), total: rows.length });

  let cols: InvoiceColumns;
  try {
    const c = JSON.parse(colsRaw);
    const idx = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : null);
    const orderCol = idx(c.orderCol), numberCol = idx(c.numberCol), startRow = idx(c.startRow);
    if (orderCol === null || numberCol === null || startRow === null) throw new Error();
    cols = { orderCol, numberCol, dateCol: idx(c.dateCol), startRow };
  } catch {
    return NextResponse.json({ error: "Sütunları seçin." }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { data: orders, error } = await supabase.from("orders").select("id, invoice_number, invoice_date");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const result = matchInvoiceRows(rows, cols, (orders ?? []).map((o) => ({ id: o.id, invoiceNumber: o.invoice_number, invoiceDate: o.invoice_date })));

  if (form?.get("apply") !== "1") return NextResponse.json({ result });

  const today = istanbulDate();
  let written = 0;
  for (const m of result.matches) {
    // Arada başkası yazdıysa ezme: yalnız hâlâ numarasız olanı güncelle
    const { data, error: upErr } = await supabase.from("orders")
      .update({ invoice_number: m.number, invoice_date: m.date ?? today })
      .eq("id", m.orderId).is("invoice_number", null).select("id");
    if (!upErr && data?.length) written++;
  }
  return NextResponse.json({ result, written });
}
