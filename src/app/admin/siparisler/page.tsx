import { Suspense } from "react";
import { unstable_noStore as noStore } from "next/cache";
import { createAdminClient } from "@/lib/supabase/server";
import OrderFilters from "./OrderFilters";
import { PageHeader } from "../_shell/ui";
import OrdersManager, { type AdminOrder } from "./OrdersManager";
import { listTemplates } from "@/lib/export/store";
import { needsInvoice } from "@/lib/invoices";
import InvoiceImport from "./InvoiceImport";
import { orderDesi, toDimensions, type ProductDimensionFields } from "@/lib/shipping/desi";

export const metadata = { title: "Siparişler | Admin" };

type Props = { searchParams: Promise<{ status?: string; from?: string; to?: string; q?: string; sf?: string; fatura?: string }> };

const VALID_STATUS = ["PENDING", "PREPARING", "SHIPPED", "DELIVERED", "CANCELLED", "CANCEL_REQUESTED"];

// Kartla ödenmiş siparişin iade durumu (liste rozeti): iade edildi / kısmi / iptal edildi ama iade yok
function refundState(o: { status: string; total: unknown; paymentMethod: string | null; paymentStatus: string | null; refunded_amount?: unknown }): AdminOrder["refund"] {
  if (o.paymentMethod !== "credit_card" || o.paymentStatus !== "paid") return null;
  const refunded = Number(o.refunded_amount ?? 0);
  if (refunded >= Number(o.total) && refunded > 0) return { kind: "full", amount: refunded };
  if (refunded > 0) return { kind: "partial", amount: refunded };
  return o.status === "CANCELLED" ? { kind: "missing", amount: 0 } : null;
}

export default async function AdminSiparislerPage({ searchParams }: Props) {
  noStore();
  const { status, from, to, q, sf, fatura } = await searchParams;
  const searchField = sf || "makbuz";
  const supabase = createAdminClient();
  const { data: allOrders } = await supabase
    .from("orders")
    .select(`id, type, status, total, createdAt, "trackingCode", carrier, "adminNote", "photosPurgedAt", "paymentMethod", "paymentStatus", refunded_amount, manual_desi, invoice_number, invoice_date, items:order_items(id, quantity, variantSelections, product:products(name, length_cm, width_cm, height_cm, weight_kg)), address:addresses!orders_addressId_fkey(fullName, city), buyer:profiles!orders_userId_fkey(fullName, email)`)
    .order("createdAt", { ascending: false });

  // Tamamlanmamış kredi kartı siparişleri admin listesinde de gizlensin
  let orders = (allOrders ?? []).filter(o =>
    o.paymentMethod === "cod" || o.paymentStatus === "paid"
  );

  // Durum filtresi
  if (status && VALID_STATUS.includes(status)) {
    orders = orders.filter(o => o.status === status);
  }
  // Fatura: kesilmemiş (iptaller hariç) / kesilmiş
  if (fatura === "yok") orders = orders.filter(o => needsInvoice({ status: o.status, invoiceDate: o.invoice_date }));
  else if (fatura === "var") orders = orders.filter(o => !!o.invoice_date);
  // Tarih aralığı (createdAt, gün bazlı — bitiş günü dahil)
  if (from) orders = orders.filter(o => o.createdAt >= from);
  if (to) orders = orders.filter(o => o.createdAt <= `${to}T23:59:59.999Z`);
  // Arama — türüne göre (varsayılan makbuz no)
  if (q?.trim()) {
    const needle = q.trim().toLocaleLowerCase("tr");
    if (searchField === "makbuz") {
      // Makbuz no = sipariş id ön eki (hex) — ascii karşılaştır
      const asciiNeedle = q.trim().toLowerCase().replace(/[#\s]/g, "");
      orders = orders.filter(o => o.id.toLowerCase().includes(asciiNeedle));
    } else if (searchField === "isim") {
      orders = orders.filter(o => {
        const buyer = o.buyer as unknown as { fullName: string | null; email: string } | null;
        const address = o.address as unknown as { fullName: string } | null;
        return [buyer?.fullName, buyer?.email, address?.fullName]
          .some(n => n?.toLocaleLowerCase("tr").includes(needle));
      });
    } else {
      // Ürün adı — siparişin herhangi bir kalemi eşleşirse
      orders = orders.filter(o =>
        (o.items ?? []).some(it => {
          const p = it.product as unknown as { name: string } | null;
          return p?.name?.toLocaleLowerCase("tr").includes(needle);
        })
      );
    }
  }

  // OrdersManager için serileştirilebilir sadeleştirme
  const managerOrders: AdminOrder[] = orders.map(o => ({
    id: o.id,
    type: (o as { type?: string }).type,
    status: o.status,
    total: Number(o.total),
    createdAt: o.createdAt,
    trackingCode: (o as { trackingCode: string | null }).trackingCode,
    carrier: (o as { carrier: string | null }).carrier,
    adminNote: (o as { adminNote: string | null }).adminNote,
    manualDesi: o.manual_desi != null ? Number(o.manual_desi) : null,
    invoiceNumber: o.invoice_number,
    invoiceDate: o.invoice_date,
    photosPurgedAt: (o as { photosPurgedAt: string | null }).photosPurgedAt,
    refund: refundState(o),
    items: (o.items ?? []).map(it => ({
      id: it.id,
      quantity: it.quantity,
      variantSelections: it.variantSelections as Record<string, { label: string }> | null,
      product: it.product as unknown as { name: string } | null,
    })),
    // Kargo desisi sunucuda hesaplanır — OrdersManager sunum katmanı olarak kalsın
    desi: orderDesi((o.items ?? []).map(it => {
      const p = it.product as unknown as ProductDimensionFields | null;
      return { dimensions: p ? toDimensions(p) : null, quantity: it.quantity };
    })),
    address: o.address as unknown as { fullName: string; city: string } | null,
    buyer: o.buyer as unknown as { fullName: string | null; email: string } | null,
  }));

  return (
    <div>
      <PageHeader title="Siparişler" meta={`${managerOrders.length} sipariş`} />
      <Suspense fallback={<div className="h-20 mb-6" />}>
        <OrderFilters />
      </Suspense>
      <InvoiceImport />
      <OrdersManager orders={managerOrders} templates={(await listTemplates(true)).map((t) => ({ id: t.id, name: t.name }))} />
    </div>
  );
}
