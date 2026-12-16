import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { buildNavlungoXlsx, navlungoRow, orderRef } from "@/lib/shipping/navlungoExcel";

type ItemRow = { orderId: string; quantity: number; product: { name: string; length_cm: number | null; width_cm: number | null; height_cm: number | null; weight_kg: number | null } | null };

// Seçili siparişleri Navlungo toplu gönderi Excel'ine döker. Uyarılar X-Export-Warnings başlığında.
export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { ids } = await req.json().catch(() => ({}));
  if (!Array.isArray(ids) || !ids.length || ids.length > 500 || !ids.every((x) => typeof x === "string")) {
    return NextResponse.json({ error: "ids gerekli" }, { status: 400 });
  }

  const db = createAdminClient();
  const { data: orders } = await db
    .from("orders")
    .select(`id, total, manual_desi, "paymentMethod", "paymentStatus", status, "createdAt", "userId", address:addresses!orders_addressId_fkey("fullName", phone, address, city, district, city_code), buyer:profiles!orders_userId_fkey(email)`)
    .in("id", ids)
    .order("createdAt", { ascending: true });
  const { data: items } = await db
    .from("order_items")
    .select(`"orderId", quantity, product:products(name, length_cm, width_cm, height_cm, weight_kg)`)
    .in("orderId", ids);

  const byOrder = new Map<string, ItemRow[]>();
  for (const it of (items ?? []) as unknown as ItemRow[]) {
    byOrder.set(it.orderId, [...(byOrder.get(it.orderId) ?? []), it]);
  }

  const rows = [];
  const warnings: { ref: string; messages: string[] }[] = [];
  const skipped: { ref: string; reason: string }[] = [];
  for (const o of (orders ?? []) as unknown as {
    id: string; total: number | string; manual_desi: number | string | null; paymentMethod: string; paymentStatus: string | null; status: string;
    address: { fullName: string | null; phone: string | null; address: string | null; city: string | null; district: string | null; city_code: string | null } | null;
    buyer: { email: string | null } | null;
  }[]) {
    // Kargoya çıkamayacak siparişler Excel'e girmez
    if (o.status === "CANCELLED" || o.status === "CANCEL_REQUESTED") { skipped.push({ ref: orderRef(o.id), reason: "iptal" }); continue; }
    if (o.paymentMethod !== "cod" && o.paymentStatus !== "paid") { skipped.push({ ref: orderRef(o.id), reason: "ödeme alınmadı" }); continue; }
    if (!o.address) { skipped.push({ ref: orderRef(o.id), reason: "teslimat adresi yok" }); continue; }

    const row = navlungoRow({
      order: { id: o.id, total: Number(o.total), paymentMethod: o.paymentMethod, manualDesi: o.manual_desi != null ? Number(o.manual_desi) : null },
      address: {
        fullName: o.address.fullName ?? "", phone: o.address.phone ?? "", address: o.address.address ?? "",
        city: o.address.city ?? "", district: o.address.district ?? "", city_code: o.address.city_code,
      },
      items: (byOrder.get(o.id) ?? []).map((it) => ({
        productName: it.product?.name ?? "Bilinmeyen ürün",
        quantity: Number(it.quantity),
        dimensions: {
          length_cm: it.product?.length_cm ?? null, width_cm: it.product?.width_cm ?? null,
          height_cm: it.product?.height_cm ?? null, weight_kg: it.product?.weight_kg ?? null,
        },
      })),
    }, o.buyer?.email ?? null);
    rows.push(row.cells);
    if (row.warnings.length) warnings.push({ ref: row.ref, messages: row.warnings });
  }

  if (!rows.length) {
    return NextResponse.json({ error: "Seçili siparişlerden hiçbiri kargoya çıkamaz", skipped }, { status: 422 });
  }

  const file = await buildNavlungoXlsx(rows);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
  return new NextResponse(Buffer.from(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="navlungo-gonderiler-${day}.xlsx"`,
      "X-Export-Warnings": encodeURIComponent(JSON.stringify({ count: rows.length, warnings, skipped })),
      "Cache-Control": "no-store",
    },
  });
}
