"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/ToastProvider";
import CustomSelect from "@/components/ui/CustomSelect";
import OrderStatusSelect from "./OrderStatusSelect";
import OrderTrackingInput from "./OrderTrackingInput";
import OrderDesiBadge from "./OrderDesiBadge";
import OrderDesiInput from "./OrderDesiInput";
import type { OrderDesiResult } from "@/lib/shipping/desi";
import OrderNoteInput from "./OrderNoteInput";
import DeletePhotosButton from "./DeletePhotosButton";
import { EmptyState, Th, money } from "../_shell/ui";

export type AdminOrder = {
  id: string;
  type?: string;
  status: string;
  total: number;
  createdAt: string;
  trackingCode: string | null;
  carrier: string | null;
  adminNote: string | null;
  photosPurgedAt: string | null;
  refund: { kind: "full" | "partial" | "missing"; amount: number } | null;
  items: { id: string; quantity: number; variantSelections: Record<string, { label: string }> | null; product: { name: string } | null }[];
  desi: OrderDesiResult;
  /** Admin'in elle girdiği toplam desi (doluysa kargoda bu kullanılır). */
  manualDesi: number | null;
  address: { fullName: string; city: string } | null;
  buyer: { fullName: string | null; email: string } | null;
};

const BULK_STATUS = [
  { value: "PREPARING", label: "Hazırlanıyor" },
  { value: "DELIVERED", label: "Teslim Edildi" },
  { value: "CANCELLED", label: "İptal" },
  { value: "PENDING", label: "Beklemede" },
];
const STATUS_LABEL: Record<string, string> = {
  PENDING: "Beklemede", PREPARING: "Hazırlanıyor",
  SHIPPED: "Kargoda", DELIVERED: "Teslim Edildi", CANCELLED: "İptal",
};

function buyerInfo(order: AdminOrder) {
  const buyerName = order.buyer?.fullName || order.buyer?.email || "—";
  const recipientName = order.address?.fullName ?? "—";
  const sameRecipient = !!order.buyer?.fullName && !!order.address?.fullName &&
    order.buyer.fullName.trim().toLowerCase() === order.address.fullName.trim().toLowerCase();
  return { buyerName, recipientName, sameRecipient };
}

function RefundBadge({ refund }: { refund: AdminOrder["refund"] }) {
  if (!refund) return null;
  const v = {
    full: { cls: "bg-green-50 text-green-700 border-green-200", text: "İade edildi" },
    partial: { cls: "bg-green-50 text-green-700 border-green-200", text: `Kısmi iade ${money(refund.amount)}` },
    missing: { cls: "bg-amber-50 text-amber-800 border-amber-200", text: "Ücret iade edilmedi" },
  }[refund.kind];
  return <span className={`inline-block mt-1 px-1.5 py-0.5 rounded border text-xs font-semibold ${v.cls}`}>{v.text}</span>;
}

function variantText(item: AdminOrder["items"][number]) {
  const v = item.variantSelections;
  return v && Object.keys(v).length > 0 ? Object.values(v).map((x) => x.label).join(", ") : null;
}

export default function OrdersManager({ orders }: { orders: AdminOrder[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState("PREPARING");
  const [applying, setApplying] = useState(false);
  type ExportKind = "addresses" | "posts";
  const [exporting, setExporting] = useState<ExportKind | null>(null);
  type ExportReport = { kind: ExportKind; count: number; warnings: { ref: string; messages: string[] }[]; skipped: { ref: string; reason: string }[] };
  const [exportReport, setExportReport] = useState<ExportReport | null>(null);

  const allSelected = orders.length > 0 && selected.size === orders.length;

  function toggle(id: string) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }
  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(orders.map((o) => o.id)));
  }

  async function applyBulk() {
    if (!selected.size) return;
    const ids = [...selected];
    if (bulkStatus === "CANCELLED" && !confirm(`${ids.length} sipariş İPTAL olarak işaretlensin mi?`)) return;
    setApplying(true);
    const res = await fetch("/api/admin/orders/bulk", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, status: bulkStatus }),
    });
    if (res.ok) {
      const { updated, failed } = await res.json();
      toast(`${updated} sipariş güncellendi${failed?.length ? `, ${failed.length} başarısız` : ""}: ${STATUS_LABEL[bulkStatus]}`);
      setSelected(new Set());
      router.refresh();
    } else {
      toast("Toplu güncelleme başarısız.", "error");
    }
    setApplying(false);
  }

  // Seçili siparişler → Navlungo toplu gönderi Excel'i (API gelene kadar elle yükleme)
  async function exportNavlungo(kind: ExportKind) {
    if (!selected.size) return;
    setExporting(kind);
    try {
      const res = await fetch("/api/admin/orders/navlungo-excel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [...selected], kind }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        toast(body?.error ?? "Excel oluşturulamadı.", "error");
        if (body?.skipped) setExportReport({ kind, count: 0, warnings: [], skipped: body.skipped });
        return;
      }
      const report = JSON.parse(decodeURIComponent(res.headers.get("X-Export-Warnings") ?? "%7B%7D")) as ExportReport;
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "navlungo-gonderiler.xlsx";
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url; a.download = name; a.click();
      URL.revokeObjectURL(url);
      setExportReport(report);
      toast(`${report.count} ${kind === "addresses" ? "adres" : "gönderi"} Excel'e aktarıldı${report.warnings.length ? `, ${report.warnings.length} siparişte eksik var` : ""}.`);
    } finally {
      setExporting(null);
    }
  }

  if (!orders.length) {
    return <EmptyState card>Bu filtrelere uyan sipariş yok.</EmptyState>;
  }

  return (
    <div>
      {/* Toplu aksiyon çubuğu */}
      {selected.size > 0 && (
        <div className="sticky top-0 z-20 mb-4 bg-primary/10 border border-primary/30 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
          <span className="text-sm font-semibold text-text">{selected.size} sipariş seçili</span>
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <CustomSelect
              value={bulkStatus}
              onChange={setBulkStatus}
              ariaLabel="Toplu durum"
              className="rounded-lg border border-border bg-white text-text text-sm font-semibold px-2.5 py-1.5"
              options={BULK_STATUS}
            />
            <button onClick={applyBulk} disabled={applying} className="px-4 py-1.5 bg-primary hover:bg-primary-hover disabled:opacity-60 text-white text-sm font-semibold rounded-full transition-colors">
              {applying ? "Uygulanıyor…" : "Uygula"}
            </button>
            {/* Navlungo: önce alıcı adresleri yüklenir, gönderide alıcı kayıtlı adreslerden seçilir */}
            {(["addresses", "posts"] as const).map((k) => (
              <button key={k} onClick={() => exportNavlungo(k)} disabled={exporting !== null}
                className="px-3 py-1.5 border border-primary text-primary hover:bg-primary/10 disabled:opacity-60 text-sm font-semibold rounded-full transition-colors whitespace-nowrap">
                {exporting === k ? "Hazırlanıyor…" : k === "addresses" ? "Navlungo adres" : "Navlungo gönderi"}
              </button>
            ))}
            <button onClick={() => setSelected(new Set())} className="text-xs text-text-light hover:text-text font-semibold">Temizle</button>
          </div>
        </div>
      )}

      {/* Navlungo Excel sonucu: eksikler ve dışarıda kalanlar */}
      {exportReport && (exportReport.warnings.length > 0 || exportReport.skipped.length > 0) && (
        <div role="status" className="mb-4 bg-white border border-border rounded-xl px-4 py-3 text-sm">
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold text-text">Navlungo {exportReport.kind === "addresses" ? "adres" : "gönderi"} Excel&apos;i: {exportReport.count} {exportReport.kind === "addresses" ? "adres" : "sipariş"} aktarıldı</p>
            <button onClick={() => setExportReport(null)} className="text-xs text-text-light hover:text-text font-semibold">Kapat</button>
          </div>
          {exportReport.warnings.length > 0 && (
            <>
              <p className="mt-2 text-text-light">{exportReport.kind === "posts"
                  ? "Bu siparişlerde eksik var. Desi boşsa siparişe elle desi girip Excel'i yeniden indir, diğer eksikleri Excel'de tamamla:"
                  : "Bu adreslerde eksik var, yüklemeden önce Excel'de tamamla:"}</p>
              <ul className="mt-1 flex flex-col gap-1">
                {exportReport.warnings.map((w) => (
                  <li key={w.ref}><span className="font-mono font-semibold text-text">#{w.ref}</span> <span className="text-text-light">{w.messages.join(" · ")}</span></li>
                ))}
              </ul>
            </>
          )}
          {exportReport.skipped.length > 0 && (
            <p className="mt-2 text-text-light">Aktarılmadı: {exportReport.skipped.map((s) => `#${s.ref} (${s.reason})`).join(", ")}</p>
          )}
        </div>
      )}

      {/* Mobil kart düzeni */}
      <div className="md:hidden flex flex-col gap-3">
        {orders.map((order) => {
          const { buyerName, recipientName, sameRecipient } = buyerInfo(order);
          const isReprint = order.type === "reprint";
          const isChecked = selected.has(order.id);
          return (
            <div key={order.id} className={`bg-white rounded-2xl border p-4 flex flex-col gap-3 ${isChecked ? "border-primary" : "border-border"}`}>
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-2">
                  <input type="checkbox" checked={isChecked} onChange={() => toggle(order.id)} className="mt-0.5 w-4 h-4 accent-primary" aria-label="Siparişi seç" />
                  <div>
                    <p className="font-mono text-xs text-text-light">#{order.id.slice(0, 8).toUpperCase()}</p>
                    <p className="text-xs text-text-light mt-0.5">{new Date(order.createdAt).toLocaleDateString("tr-TR")}</p>
                    {isReprint && <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-xs font-semibold bg-accent/40 text-text">Yeniden Baskı</span>}
                    <RefundBadge refund={order.refund} />
                  </div>
                </div>
                <p className="font-semibold text-primary tabular-nums">{money(order.total)}</p>
              </div>

              <div className="text-sm">
                <p className="font-semibold text-text">{buyerName}</p>
                {!sameRecipient && <p className="text-xs text-text-light mt-0.5">Teslim alan: {recipientName}</p>}
                {order.address?.city && <p className="text-xs text-text-light">{order.address.city}</p>}
              </div>

              <div className="border-t border-border pt-2">
                {order.items.slice(0, 2).map((item) => (
                  <div key={item.id} className="text-xs mb-1 last:mb-0">
                    <span className="text-text">{item.product?.name} ×{item.quantity}</span>
                    {variantText(item) && <span className="text-text-light"> — {variantText(item)}</span>}
                  </div>
                ))}
                {order.items.length > 2 && <p className="text-xs text-text-light mt-1">+{order.items.length - 2} ürün daha</p>}
              </div>

              <div className="border-t border-border pt-3">
                <OrderStatusSelect orderId={order.id} currentStatus={order.status} currentCode={order.trackingCode} />
              </div>

              <details className="group border-t border-border pt-2">
                <summary className="flex cursor-pointer list-none items-center justify-between py-1 text-sm font-semibold text-text-light">
                  <span>Kargo, not ve makbuz{order.trackingCode ? " · kargo kodu var" : ""}{order.adminNote ? " · not var" : ""}</span>
                  <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true" className="transition-transform group-open:rotate-180"><path d="m5 8 5 5 5-5" /></svg>
                </summary>
                <div className="flex flex-col gap-3 pt-2">
                  <OrderTrackingInput orderId={order.id} currentCode={order.trackingCode} currentCarrier={order.carrier} />
                  <OrderDesiBadge desi={order.desi} manualDesi={order.manualDesi} />
                  <OrderDesiInput orderId={order.id} manualDesi={order.manualDesi} />
                  <OrderNoteInput orderId={order.id} currentNote={order.adminNote} />
                  <div className="flex items-center gap-4 flex-wrap">
                    <a href={`/admin/siparisler/${order.id}/makbuz`} target="_blank" rel="noopener noreferrer" className="text-sm text-text-light font-semibold hover:text-text">Makbuzu yazdır</a>
                    <DeletePhotosButton orderId={order.id} purged={!!order.photosPurgedAt} />
                  </div>
                </div>
              </details>

              <Link href={`/siparisler/${order.id}?from=admin`} className="text-sm text-primary font-semibold py-1">Siparişin detayı</Link>
            </div>
          );
        })}
      </div>

      {/* Masaüstü tablo */}
      <div className="hidden md:block bg-white rounded-2xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-bg">
              <tr className="text-text-light">
                <th scope="col" className="px-4 py-3">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} className="w-4 h-4 accent-primary" aria-label="Tümünü seç" />
                </th>
                <Th>Sipariş</Th>
                <Th>Müşteri</Th>
                <Th>Ürünler</Th>
                <Th>Durum</Th>
                <Th>Kargo kodu</Th>
                <Th align="right">Toplam</Th>
                <Th><span className="sr-only">İşlemler</span></Th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const { buyerName, recipientName, sameRecipient } = buyerInfo(order);
                const isChecked = selected.has(order.id);
                return (
                  <React.Fragment key={order.id}>
                    <tr className={`border-b border-border transition-colors ${isChecked ? "bg-primary/5" : "hover:bg-bg"}`}>
                      <td className="px-4 py-4 align-top">
                        <input type="checkbox" checked={isChecked} onChange={() => toggle(order.id)} className="w-4 h-4 accent-primary" aria-label="Siparişi seç" />
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-mono text-text-light text-xs">#{order.id.slice(0, 8).toUpperCase()}</p>
                        <p className="text-xs text-text-light mt-0.5">{new Date(order.createdAt).toLocaleDateString("tr-TR")}</p>
                        {order.type === "reprint" && <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-xs font-semibold bg-accent/40 text-text">Yeniden Baskı</span>}
                        <div><RefundBadge refund={order.refund} /></div>
                      </td>
                      <td className="px-4 py-4 text-text-light">
                        <p className="text-text font-semibold text-xs">{buyerName}</p>
                        {!sameRecipient && <p className="text-xs mt-0.5"><span className="text-text-light">Teslim alan:</span> {recipientName}</p>}
                        <p className="text-xs mt-0.5">{order.address?.city}</p>
                      </td>
                      <td className="px-4 py-4">
                        {order.items.map((item) => (
                          <div key={item.id} className="mb-1 last:mb-0">
                            <p className="text-text">{item.product?.name} ×{item.quantity}</p>
                            {variantText(item) && <p className="text-xs text-text-light">{variantText(item)}</p>}
                          </div>
                        ))}
                      </td>
                      <td className="px-4 py-4">
                        <OrderStatusSelect orderId={order.id} currentStatus={order.status} currentCode={order.trackingCode} />
                      </td>
                      <td className="px-4 py-4">
                        <OrderTrackingInput orderId={order.id} currentCode={order.trackingCode} currentCarrier={order.carrier} />
                        <OrderDesiBadge desi={order.desi} manualDesi={order.manualDesi} />
                  <OrderDesiInput orderId={order.id} manualDesi={order.manualDesi} />
                      </td>
                      <td className="px-4 py-4 text-right font-semibold text-primary tabular-nums whitespace-nowrap">{money(order.total)}</td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <Link href={`/siparisler/${order.id}?from=admin`} className="text-xs text-primary hover:underline font-semibold">Detay</Link>
                        <a href={`/admin/siparisler/${order.id}/makbuz`} target="_blank" rel="noopener noreferrer" className="block mt-1 text-xs text-text-light hover:text-text font-semibold">Makbuz</a>
                        <div className="mt-1"><DeletePhotosButton orderId={order.id} purged={!!order.photosPurgedAt} /></div>
                      </td>
                    </tr>
                    <tr className="border-b border-border last:border-0 bg-bg/40">
                      <td colSpan={8} className="px-6 pb-3 pt-1">
                        <OrderNoteInput orderId={order.id} currentNote={order.adminNote} />
                      </td>
                    </tr>
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
