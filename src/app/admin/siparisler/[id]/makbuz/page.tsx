import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { createAdminClient } from "@/lib/supabase/server";
import { signUploadedImages } from "@/lib/uploads";
import { type DocSectionKey } from "@/lib/documents";
import { getMakbuzConfig } from "@/lib/documents.server";
import { contactPhone, displayPhone } from "@/lib/phone";
import MakbuzActions from "./MakbuzActions";

export const metadata = { title: "İş Makbuzu | Admin" };

const STATUS_LABEL: Record<string, string> = {
  PENDING: "Beklemede", PREPARING: "Hazırlanıyor",
  SHIPPED: "Kargoda", DELIVERED: "Teslim Edildi",
  CANCELLED: "İptal", CANCEL_REQUESTED: "İptal Talebi",
};

type Props = { params: Promise<{ id: string }> };

export default async function MakbuzPage({ params }: Props) {
  const { id } = await params;
  const supabase = createAdminClient();

  const [{ data: order }, config] = await Promise.all([
    supabase
      .from("orders")
      .select(`id, status, subtotal, "shippingFee", discount_amount, discount_code, total, createdAt, "trackingCode", "adminNote", type, "photosPurgedAt",
        items:order_items(id, quantity, "unitPrice", variantSelections, uploadedImages, product:products(name)),
        address:addresses!orders_addressId_fkey(fullName, phone, address, city, district, zip),
        buyer:profiles!orders_userId_fkey(fullName, phone, email)`)
      .eq("id", id)
      .single(),
    getMakbuzConfig(),
  ]);

  if (!order) notFound();

  const items = await Promise.all(
    (order.items ?? []).map(async (it) => ({
      ...it,
      // Fotoğraflar R2'den silindiyse (photosPurgedAt) path'ler ölü → makbuzda gösterme.
      signed: config.showPhotos && !order.photosPurgedAt ? await signUploadedImages(it.uploadedImages as string[] | null) : [],
    }))
  );

  const address = order.address as unknown as { fullName: string; phone: string; address: string; city: string; district: string; zip: string | null } | null;
  const buyer = order.buyer as unknown as { fullName: string | null; phone: string | null; email: string } | null;
  const orderNo = order.id.slice(0, 8).toUpperCase();

  const tl = (n: number) => `${Number(n).toLocaleString("tr-TR")} ₺`;

  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://anibaski.com";
  const qrDataUrl = config.showQr
    ? await QRCode.toDataURL(`${base}/siparisler/${order.id}?from=admin`, { margin: 1, width: 220 })
    : null;

  const printCss = `
    @media print {
      @page { size: A4; margin: 12mm; }
      body * { visibility: hidden !important; }
      #makbuz, #makbuz * { visibility: visible !important; }
      #makbuz { position: absolute; left: 0; top: 0; width: 100%; }
      .no-print { display: none !important; }
    }
  `;

  // Bölüm render fonksiyonları
  const sectionNodes: Record<DocSectionKey, React.ReactNode> = {
    meta: (
      <div key="meta" className="grid grid-cols-3 gap-3 text-sm mb-4">
        <div><p className="text-black/50 text-xs">Sipariş Tarihi</p><p className="font-semibold">{new Date(order.createdAt).toLocaleDateString("tr-TR")}</p></div>
        <div><p className="text-black/50 text-xs">Durum</p><p className="font-semibold">{STATUS_LABEL[order.status] ?? order.status}</p></div>
        <div><p className="text-black/50 text-xs">Tür</p><p className="font-semibold">{order.type === "reprint" ? "Yeniden Baskı" : "Standart"}</p></div>
      </div>
    ),
    customer: (
      <div key="customer" className="grid grid-cols-2 gap-4 text-sm mb-4">
        <div className="border border-black/20 rounded p-3">
          <p className="text-black/50 text-xs mb-1">Müşteri</p>
          <p className="font-semibold">{buyer?.fullName || buyer?.email || "—"}</p>
          {buyer?.phone && <p>{buyer.phone}</p>}
        </div>
        <div className="border border-black/20 rounded p-3">
          <p className="text-black/50 text-xs mb-1">Teslim Adresi</p>
          <p className="font-semibold">{address?.fullName ?? "—"}{address && contactPhone(address.phone, buyer?.phone) ? ` · ${displayPhone(contactPhone(address.phone, buyer?.phone))}` : ""}</p>
          {address && <p className="text-xs">{address.address}, {address.district} / {address.city} {address.zip ?? ""}</p>}
        </div>
      </div>
    ),
    products: (
      <table key="products" className="w-full text-sm border border-black/20 mb-4">
        <thead>
          <tr className="bg-black/5 text-left">
            <th className="px-2 py-1.5 w-8">#</th>
            <th className="px-2 py-1.5">Ürün</th>
            <th className="px-2 py-1.5">Seçenekler</th>
            <th className="px-2 py-1.5 w-12 text-center">Adet</th>
            {config.showPrices && <th className="px-2 py-1.5 w-24 text-right">Birim</th>}
            {config.showPrices && <th className="px-2 py-1.5 w-24 text-right">Tutar</th>}
          </tr>
        </thead>
        <tbody>
          {items.map((it, i) => {
            const product = it.product as unknown as { name: string } | null;
            const variants = it.variantSelections as Record<string, { label: string }> | null;
            const variantText = variants && Object.keys(variants).length > 0
              ? Object.values(variants).map((v) => v.label).join(", ") : "—";
            const unit = Number(it.unitPrice ?? 0);
            return (
              <tr key={it.id} className="border-t border-black/10 align-top">
                <td className="px-2 py-2">{i + 1}</td>
                <td className="px-2 py-2">
                  <p className="font-semibold">{product?.name ?? "—"}</p>
                  {it.signed.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {it.signed.map((url, j) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={j} src={url} alt="" width={44} height={44} className="w-11 h-11 object-cover border border-black/20 rounded" />
                      ))}
                    </div>
                  )}
                </td>
                <td className="px-2 py-2">{variantText}</td>
                <td className="px-2 py-2 text-center font-semibold">{it.quantity}</td>
                {config.showPrices && <td className="px-2 py-2 text-right whitespace-nowrap">{tl(unit)}</td>}
                {config.showPrices && <td className="px-2 py-2 text-right font-semibold whitespace-nowrap">{tl(unit * it.quantity)}</td>}
              </tr>
            );
          })}
        </tbody>
        {config.showPrices && (() => {
          const subtotal = Number(order.subtotal ?? 0);
          const shipping = Number(order.shippingFee ?? 0);
          const discount = Number(order.discount_amount ?? 0);
          const code = order.discount_code as string | null;
          return (
            <tfoot>
              <tr className="border-t-2 border-black">
                <td colSpan={5} className="px-2 py-1.5 text-right text-black/60">Ara Toplam</td>
                <td className="px-2 py-1.5 text-right whitespace-nowrap">{tl(subtotal)}</td>
              </tr>
              {discount > 0 && (
                <tr>
                  <td colSpan={5} className="px-2 py-1.5 text-right text-black/60">İndirim{code ? ` (${code})` : ""}</td>
                  <td className="px-2 py-1.5 text-right whitespace-nowrap">−{tl(discount)}</td>
                </tr>
              )}
              <tr>
                <td colSpan={5} className="px-2 py-1.5 text-right text-black/60">Kargo</td>
                <td className="px-2 py-1.5 text-right whitespace-nowrap">{shipping > 0 ? tl(shipping) : "Ücretsiz"}</td>
              </tr>
              <tr className="border-t border-black/30">
                <td colSpan={5} className="px-2 py-2 text-right font-semibold">Genel Toplam</td>
                <td className="px-2 py-2 text-right font-bold whitespace-nowrap">{tl(Number(order.total))}</td>
              </tr>
            </tfoot>
          );
        })()}
      </table>
    ),
    adminNote: order.adminNote ? (
      <div key="adminNote" className="border border-black/20 rounded p-3 text-sm mb-4">
        <p className="text-black/50 text-xs mb-1">İç Not</p>
        <p>{order.adminNote as string}</p>
      </div>
    ) : null,
    processSteps: (
      <div key="processSteps" className="border-t-2 border-black pt-3 mb-4">
        <p className="text-xs text-black/50 mb-2">Süreç Takibi (elle işaretle)</p>
        <div className="flex flex-wrap gap-4 text-sm">
          {config.processSteps.map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span className="inline-block w-4 h-4 border-2 border-black rounded-sm" /> {s}
            </span>
          ))}
        </div>
      </div>
    ),
    trackingCode: (
      <div key="trackingCode" className="text-sm mb-2">
        <span className="text-black/50 text-xs">Kargo Kodu: </span>
        <span className="font-mono">{(order.trackingCode as string | null) || "____________________"}</span>
      </div>
    ),
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      <style dangerouslySetInnerHTML={{ __html: printCss }} />
      <MakbuzActions />

      <div id="makbuz" className="bg-white text-black border border-black/20 rounded-lg p-6 print:border-0 print:rounded-none">
        {/* Başlık + QR */}
        <div className="flex items-start justify-between border-b-2 border-black pb-3 mb-4">
          <div>
            {config.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={config.logoUrl} alt="Logo" className="h-10 mb-1 object-contain" />
            ) : (
              <p className="text-2xl font-bold">AnıBaskı</p>
            )}
            <p className="text-sm uppercase tracking-wide text-black/60">{config.headerTitle}</p>
            <p className="mt-2 text-3xl font-mono font-bold">#{orderNo}</p>
          </div>
          {qrDataUrl && (
            <div className="text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrDataUrl} alt="Sipariş QR" width={110} height={110} />
              <p className="text-[10px] text-black/50 mt-1">okut → sipariş</p>
            </div>
          )}
        </div>

        {/* Bölümler — config sırasına ve aç/kapa durumuna göre */}
        {config.sections.filter((s) => s.enabled).map((s) => sectionNodes[s.key])}

        {config.footerText && (
          <p className="text-xs text-black/50 border-t border-black/20 pt-2 mt-2">{config.footerText}</p>
        )}
      </div>
    </div>
  );
}
