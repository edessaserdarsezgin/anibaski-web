// Bildirimler için siparişi DB'den tek seferde okur — sipariş oluşturma (kapıda ödeme)
// ve PayTR onayı aynı veriyle aynı mesajları üretir.
import { createAdminClient } from "@/lib/supabase/server";
import { collectOrderNotes } from "@/lib/orderNote";

export type NotifyOrderItem = {
  productName: string;
  variants: string | null;
  quantity: number;
  unitPrice: number;
  uploadedImages: string[];
};

export type NotifyOrder = {
  id: string;
  orderNo: string;
  paymentMethod: string | null;
  subtotal: number;
  shippingFee: number;
  codFee: number;
  total: number;
  discountCode: string | null;
  discountAmount: number | null;
  orderNote: string | null;
  items: NotifyOrderItem[];
  address: { fullName: string; phone: string; address: string; district: string; city: string } | null;
  customer: {
    email: string | null;
    fullName: string | null;
    phone: string | null;
    phoneVerified: boolean;
    notifyDeliveryContact: boolean;
  };
};

export const orderNoOf = (id: string) => id.slice(0, 8).toUpperCase();

/** variantSelections: { "Boyut": { label: "40 × 40 cm", ... } } → "Boyut: 40 × 40 cm" */
export function variantText(vs: unknown): string | null {
  if (!vs || typeof vs !== "object") return null;
  const parts = Object.entries(vs as Record<string, unknown>).map(([k, v]) => {
    const label = v && typeof v === "object" ? (v as { label?: unknown }).label : v;
    return label ? `${k}: ${String(label)}` : null;
  }).filter(Boolean);
  return parts.length ? parts.join(", ") : null;
}

export async function loadNotifyOrder(orderId: string): Promise<NotifyOrder | null> {
  const db = createAdminClient();
  const { data: o } = await db.from("orders")
    .select(`id, "userId", "addressId", "paymentMethod", subtotal, "shippingFee", "codFee", total, discount_code, discount_amount`)
    .eq("id", orderId).single();
  if (!o) return null;

  const [{ data: items }, { data: address }, { data: profile }] = await Promise.all([
    db.from("order_items").select(`quantity, "unitPrice", "uploadedImages", "variantSelections", product:products(name, order_note)`).eq("orderId", orderId),
    o.addressId
      ? db.from("addresses").select(`"fullName", phone, address, district, city`).eq("id", o.addressId).single()
      : Promise.resolve({ data: null }),
    db.from("profiles").select(`email, "fullName", phone, phone_verified, notify_delivery_contact`).eq("id", o.userId).single(),
  ]);

  type ItemRow = { quantity: number; unitPrice: number | string; uploadedImages: string[] | null; variantSelections: unknown; product: { name: string; order_note: string | null } | null };
  const rows = (items ?? []) as unknown as ItemRow[];

  return {
    id: o.id,
    orderNo: orderNoOf(o.id),
    paymentMethod: o.paymentMethod,
    subtotal: Number(o.subtotal),
    shippingFee: Number(o.shippingFee),
    codFee: Number(o.codFee ?? 0),
    total: Number(o.total),
    discountCode: o.discount_code ?? null,
    discountAmount: o.discount_amount ? Number(o.discount_amount) : null,
    orderNote: collectOrderNotes(rows.map((r) => r.product?.order_note)),
    items: rows.map((r) => ({
      productName: r.product?.name ?? "Ürün",
      variants: variantText(r.variantSelections),
      quantity: r.quantity,
      unitPrice: Number(r.unitPrice),
      uploadedImages: r.uploadedImages ?? [],
    })),
    address: address as NotifyOrder["address"],
    customer: {
      email: profile?.email ?? null,
      fullName: profile?.fullName ?? null,
      phone: profile?.phone ?? null,
      phoneVerified: profile?.phone_verified === true,
      notifyDeliveryContact: profile?.notify_delivery_contact === true,
    },
  };
}
