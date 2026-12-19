import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { updateOrderStatus } from "@/lib/orders/updateStatus";
import { createAdminClient } from "@/lib/supabase/server";
import { istanbulDate } from "@/lib/invoices";

// Toplu durum güncelleme — [ids] siparişlerine tek durum uygular.
export async function PATCH(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { ids, status, invoice } = await req.json();
  if (!Array.isArray(ids) || !ids.length) {
    return NextResponse.json({ error: "ids gerekli" }, { status: 400 });
  }

  // "Fatura kesildi" (numarasız): yalnız henüz işaretlenmemişlere bugünün tarihi
  if (invoice === true) {
    const { data, error } = await createAdminClient().from("orders")
      .update({ invoice_date: istanbulDate() })
      .in("id", ids).is("invoice_date", null).select("id");
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ updated: data?.length ?? 0, failed: [] });
  }

  let updated = 0;
  const failed: string[] = [];
  for (const id of ids) {
    const result = await updateOrderStatus(admin, id, status);
    if (result.ok) updated++;
    else failed.push(id);
  }

  return NextResponse.json({ updated, failed });
}
