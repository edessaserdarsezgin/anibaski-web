import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { normalizePhone } from "@/lib/phone";
import {
  buildNavlungoAddressXlsx, buildNavlungoXlsx, navlungoAddressRow, navlungoRow, orderRef, type Cell,
} from "@/lib/shipping/navlungoExcel";

type ItemRow = { orderId: string; quantity: number; product: { name: string; length_cm: number | null; width_cm: number | null; height_cm: number | null; weight_kg: number | null } | null };
type OrderRow = {
  id: string; total: number | string; manual_desi: number | string | null; paymentMethod: string; paymentStatus: string | null; status: string;
  address: { fullName: string | null; phone: string | null; address: string | null; city: string | null; district: string | null; city_code: string | null } | null;
  buyer: { email: string | null } | null;
};

// Seçili siparişler → Navlungo Excel'i.
//   kind=posts (varsayılan): toplu gönderi şablonu
//   kind=addresses: alıcı adres defteri şablonu (teslimat adresleri, tekrarsız)
// Uyarılar ve dışarıda kalanlar X-Export-Warnings başlığında.
export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { ids, kind = "posts" } = await req.json().catch(() => ({}));
  if (!Array.isArray(ids) || !ids.length || ids.length > 500 || !ids.every((x) => typeof x === "string")) {
    return NextResponse.json({ error: "ids gerekli" }, { status: 400 });
  }
  if (kind !== "posts" && kind !== "addresses") return NextResponse.json({ error: "kind geçersiz" }, { status: 400 });

  const db = createAdminClient();
  const { data: orders } = await db
    .from("orders")
    .select(`id, total, manual_desi, "paymentMethod", "paymentStatus", status, "createdAt", address:addresses!orders_addressId_fkey("fullName", phone, address, city, district, city_code), buyer:profiles!orders_userId_fkey(email)`)
    .in("id", ids)
    .order("createdAt", { ascending: true });

  // Kargoya çıkamayacak siparişler iki Excel'e de girmez
  const eligible: (OrderRow & { address: NonNullable<OrderRow["address"]> })[] = [];
  const skipped: { ref: string; reason: string }[] = [];
  for (const o of (orders ?? []) as unknown as OrderRow[]) {
    const ref = orderRef(o.id);
    if (o.status === "CANCELLED" || o.status === "CANCEL_REQUESTED") skipped.push({ ref, reason: "iptal" });
    else if (o.paymentMethod !== "cod" && o.paymentStatus !== "paid") skipped.push({ ref, reason: "ödeme alınmadı" });
    else if (!o.address) skipped.push({ ref, reason: "teslimat adresi yok" });
    else eligible.push(o as OrderRow & { address: NonNullable<OrderRow["address"]> });
  }
  if (!eligible.length) {
    return NextResponse.json({ error: "Seçili siparişlerden hiçbiri kargoya çıkamaz", skipped }, { status: 422 });
  }

  const rows: Cell[][] = [];
  const warnings: { ref: string; messages: string[] }[] = [];
  const addr = (o: (typeof eligible)[number]) => ({
    fullName: o.address.fullName ?? "", phone: o.address.phone ?? "", address: o.address.address ?? "",
    city: o.address.city ?? "", district: o.address.district ?? "", city_code: o.address.city_code,
  });

  if (kind === "addresses") {
    const seen = new Set<string>();
    for (const o of eligible) {
      const a = addr(o);
      // Aynı alıcı + adres birden çok siparişte olabilir → tek kayıt
      const key = [a.fullName, normalizePhone(a.phone), a.address, a.district].map((x) => x.trim().toLocaleLowerCase("tr-TR")).join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      const row = navlungoAddressRow(a, o.buyer?.email ?? null);
      rows.push(row.cells);
      if (row.warnings.length) warnings.push({ ref: orderRef(o.id), messages: row.warnings });
    }
  } else {
    const { data: items } = await db
      .from("order_items")
      .select(`"orderId", quantity, product:products(name, length_cm, width_cm, height_cm, weight_kg)`)
      .in("orderId", eligible.map((o) => o.id));
    const byOrder = new Map<string, ItemRow[]>();
    for (const it of (items ?? []) as unknown as ItemRow[]) {
      byOrder.set(it.orderId, [...(byOrder.get(it.orderId) ?? []), it]);
    }
    for (const o of eligible) {
      const row = navlungoRow({
        order: { id: o.id, total: Number(o.total), paymentMethod: o.paymentMethod, manualDesi: o.manual_desi != null ? Number(o.manual_desi) : null },
        address: addr(o),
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
  }

  const file = kind === "addresses" ? await buildNavlungoAddressXlsx(rows) : await buildNavlungoXlsx(rows);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
  const name = kind === "addresses" ? `navlungo-adresler-${day}.xlsx` : `navlungo-gonderiler-${day}.xlsx`;
  return new NextResponse(Buffer.from(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
      "X-Export-Warnings": encodeURIComponent(JSON.stringify({ kind, count: rows.length, warnings, skipped })),
      "Cache-Control": "no-store",
    },
  });
}
