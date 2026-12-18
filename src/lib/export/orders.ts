// Seçili siparişleri şablon motorunun bağlamına (ExportOrder) çevirir (sunucu).
import { createAdminClient } from "@/lib/supabase/server";
import { contactPhone, normalizePhone } from "@/lib/phone";
import { buildShipmentRequest } from "@/lib/shipping/carrier/request";
import { cityNameFromCode } from "@/lib/shipping/cities";
import { orderVat } from "@/lib/vat";
import type { ExportOrder, ExportParty } from "./fields";

type Addr = { fullName: string | null; phone: string | null; address: string | null; city: string | null; district: string | null; city_code: string | null };
type Item = { quantity: number; unitPrice: number | string; vat_rate: number | string | null; product: { name: string; length_cm: number | null; width_cm: number | null; height_cm: number | null; weight_kg: number | null } | null };
type Row = {
  id: string; createdAt: string; status: string; paymentMethod: string; paymentStatus: string | null;
  total: number | string; shippingFee: number | string | null; codFee: number | string | null; discount_amount: number | string | null;
  fee_vat_rate: number | string | null; manual_desi: number | string | null;
  address: Addr | null; billing: Addr | null; buyer: { email: string | null; phone: string | null } | null; items: Item[] | null;
};

const num = (v: number | string | null | undefined) => Number(v ?? 0);
// Oran boşsa (olmamalı: kolon varsayılanı 20) yasal genel oran
const rate = (v: number | string | null) => (v == null ? 20 : Number(v));

export function orderRef(id: string): string {
  return id.replace(/-/g, "").slice(0, 8).toUpperCase();
}

function party(a: Addr, phone: string): ExportParty {
  return {
    name: (a.fullName ?? "").trim(), phone, address: (a.address ?? "").trim(),
    city: cityNameFromCode(a.city_code) ?? (a.city ?? "").trim(), district: (a.district ?? "").trim(),
  };
}

export type LoadResult = { orders: ExportOrder[]; skipped: { ref: string; reason: string }[] };

/** İptal edilen, ödemesi alınmamış ya da adresi olmayan sipariş dışarıda kalır (sebebiyle). */
export async function loadExportOrders(ids: string[]): Promise<LoadResult> {
  const { data } = await createAdminClient()
    .from("orders")
    .select(`id, "createdAt", status, "paymentMethod", "paymentStatus", total, "shippingFee", "codFee", discount_amount, fee_vat_rate, manual_desi,
      address:addresses!orders_addressId_fkey("fullName", phone, address, city, district, city_code),
      billing:addresses!orders_billingAddressId_fkey("fullName", phone, address, city, district, city_code),
      buyer:profiles!orders_userId_fkey(email, phone),
      items:order_items(quantity, "unitPrice", vat_rate, product:products(name, length_cm, width_cm, height_cm, weight_kg))`)
    .in("id", ids)
    .order("createdAt", { ascending: true });

  const orders: ExportOrder[] = [];
  const skipped: LoadResult["skipped"] = [];
  for (const o of (data ?? []) as unknown as Row[]) {
    const ref = orderRef(o.id);
    if (o.status === "CANCELLED" || o.status === "CANCEL_REQUESTED") { skipped.push({ ref, reason: "iptal" }); continue; }
    if (o.paymentMethod !== "cod" && o.paymentStatus !== "paid") { skipped.push({ ref, reason: "ödeme alınmadı" }); continue; }
    if (!o.address) { skipped.push({ ref, reason: "teslimat adresi yok" }); continue; }

    const phoneRaw = contactPhone(o.address.phone, o.buyer?.phone);
    const phone10 = normalizePhone(phoneRaw);
    const items = o.items ?? [];
    const built = buildShipmentRequest({
      order: { id: o.id, total: num(o.total), paymentMethod: o.paymentMethod, manualDesi: o.manual_desi != null ? num(o.manual_desi) : null },
      address: {
        fullName: o.address.fullName ?? "", phone: phoneRaw, address: o.address.address ?? "",
        city: o.address.city ?? "", district: o.address.district ?? "", city_code: o.address.city_code,
      },
      items: items.map((it) => ({
        productName: it.product?.name ?? "Bilinmeyen ürün", quantity: Number(it.quantity),
        dimensions: {
          length_cm: it.product?.length_cm ?? null, width_cm: it.product?.width_cm ?? null,
          height_cm: it.product?.height_cm ?? null, weight_kg: it.product?.weight_kg ?? null,
        },
      })),
    });

    orders.push({
      id: o.id, ref, createdAt: o.createdAt,
      paymentMethod: o.paymentMethod, total: num(o.total), shippingFee: num(o.shippingFee), codFee: num(o.codFee), discount: num(o.discount_amount),
      email: o.buyer?.email ?? "",
      ship: party(o.address, phone10),
      bill: party(o.billing ?? o.address, phone10),
      phone10, phoneIsMobile: /^5\d{9}$/.test(phone10),
      // Ölçü/adres eksikse desi boş kalır: yanlış desiyle gönderi açılmasın
      shipment: built.ok ? { desi: built.request.parcel.desi, parcels: built.request.parcel.pieceCount } : null,
      shipmentMissing: built.ok ? [] : built.missing,
      vat: orderVat({
        items: items.map((it) => ({ label: it.product?.name ?? "Ürün", unitPrice: num(it.unitPrice), quantity: Number(it.quantity), rate: rate(it.vat_rate) })),
        discount: num(o.discount_amount), shippingFee: num(o.shippingFee), codFee: num(o.codFee), feeRate: rate(o.fee_vat_rate),
      }),
      itemsSummary: items.map((it) => `${it.quantity} × ${it.product?.name ?? "Ürün"}`).join(", "),
    });
  }
  return { orders, skipped };
}
