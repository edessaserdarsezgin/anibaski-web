import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { INVOICE_NUMBER_MAX, istanbulDate, parseInvoiceNumber } from "@/lib/invoices";

// Siparişin faturası: { number } → numarayla kesildi (tarih yoksa bugün); { number: null, issued: true } → numarasız kesildi;
// { clear: true } → kesilmedi.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const supabase = createAdminClient();

  if (body.clear === true) {
    const { error } = await supabase.from("orders").update({ invoice_number: null, invoice_date: null }).eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  const number = parseInvoiceNumber(body.number);
  if (number === undefined) return NextResponse.json({ error: `Fatura no en fazla ${INVOICE_NUMBER_MAX} karakter olmalı` }, { status: 400 });
  if (number === null && body.issued !== true) return NextResponse.json({ error: "Fatura no girin" }, { status: 400 });

  const { data: cur } = await supabase.from("orders").select("invoice_date").eq("id", id).maybeSingle();
  if (!cur) return NextResponse.json({ error: "Sipariş bulunamadı" }, { status: 404 });
  const { error } = await supabase.from("orders")
    .update({ invoice_number: number, invoice_date: cur.invoice_date ?? istanbulDate() })
    .eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
