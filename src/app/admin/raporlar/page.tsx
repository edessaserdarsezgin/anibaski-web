import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { parseRange, fetchReportData, summarize, byStatus, byPayment, byProduct, vatSummary, paymentSummary } from "@/lib/reports";
import { readPaymentSettings, syncMissingPaymentFees } from "@/lib/paymentSettings";
import DateRangePicker from "./DateRangePicker";
import ReportActions from "./ReportActions";

export const metadata = { title: "Satış Raporları | Admin" };

const tl = (n: number) => `${n.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ₺`;
const monthLabel = (ym: string) => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" });
const STATUS_TR: Record<string, string> = { PENDING: "Beklemede", PREPARING: "Hazırlanıyor", SHIPPED: "Kargoda", DELIVERED: "Teslim", CANCELLED: "İptal", CANCEL_REQUESTED: "İptal Talebi" };

type Props = { searchParams: Promise<{ from?: string; to?: string }> };

export default async function RaporlarPage({ searchParams }: Props) {
  noStore();
  const { from, to } = await searchParams;
  const range = parseRange(from, to);
  // PayTR komisyonu henüz çekilmemiş kart siparişlerini önce tamamla (callback anında gelmemiş olabilir)
  await syncMissingPaymentFees();
  const [{ orders, items, refunds }, paySettings] = await Promise.all([fetchReportData(range), readPaymentSettings()]);
  const s = summarize(orders, refunds);
  const statuses = byStatus(orders);
  const payments = byPayment(orders);
  const products = byProduct(items);
  const vat = vatSummary(orders, refunds);
  const pay = paymentSummary(orders, refunds, paySettings);
  const ledger = [
    { label: "Brüt satış", value: tl(pay.gross) },
    { label: "İadeler", value: pay.refunds ? `−${tl(pay.refunds)}` : "—", minus: !!pay.refunds },
    {
      label: "Kart komisyonu (PayTR)", minus: !!pay.cardFee,
      value: pay.cardFee ? `−${tl(pay.cardFee)}` : "—",
      note: pay.cardCount ? (pay.cardFeeEstimated ? `${pay.cardCount} sipariş · ${tl(pay.cardFeeEstimated)} tahmini (PayTR'dan henüz çekilmedi)` : `${pay.cardCount} sipariş · PayTR'ın gerçek kesintisi`) : undefined,
    },
    {
      label: "İadede geri gelen komisyon",
      value: pay.feeReturned ? `+${tl(pay.feeReturned)}` : "—",
      note: pay.feeReturned ? "PayTR iade edilen tutarın komisyonunu geri verir" : undefined,
    },
    {
      label: "Kapıda tahsilat ücreti", minus: !!pay.codFee,
      value: pay.codFee ? `−${tl(pay.codFee)}` : "—",
      note: pay.codCount ? (pay.codFee ? `${pay.codCount} sipariş · Ödeme ayarındaki ücretle` : `${pay.codCount} sipariş · ücret girilmemiş (Admin › Ödeme)`) : undefined,
    },
    {
      label: "Kargo (taşıyıcıya ödenen)", minus: !!pay.shipping,
      value: pay.shipping ? `−${tl(pay.shipping)}` : "—",
      note: pay.shippingCount
        ? `${pay.shippingCount} gönderi · Ödeme ayarındaki desi tarifesiyle${pay.shippingEstimatedCount ? ` · ${pay.shippingEstimatedCount} siparişte ürün ölçüsü eksik, tahmini` : ""}`
        : paySettings.shippingCostTiers.length ? undefined : "Kargo tarifesi girilmemiş (Admin › Ödeme)",
    },
  ];

  const money = [
    { label: "Brüt satış", value: tl(s.revenue), note: `${s.count} ödenmiş sipariş` },
    { label: "İadeler", value: s.refundTotal ? `−${tl(s.refundTotal)}` : tl(0), note: s.refundCount ? `${s.refundCount} iade` : "Bu aralıkta iade yok", tone: s.refundTotal ? "text-red-700" : "text-text" },
    { label: "Net ciro", value: tl(s.net), note: "Brüt satış − iadeler", strong: true },
  ];
  const cards = [
    { label: "Sipariş sayısı", value: s.count },
    { label: "Ortalama sepet", value: tl(s.avg) },
    { label: "İptal edilen sipariş", value: s.cancelledCount },
  ];
  const box = "bg-white rounded-2xl border border-border";

  return (
    <div>
      <div className="flex items-start justify-between mb-6 gap-4 flex-wrap">
        <h1 className="font-serif text-3xl text-text">Satış Raporları</h1>
        <DateRangePicker from={range.fromDate} to={range.toDate} />
      </div>
      <p className="text-sm text-text-light mb-4">{fmtDate(range.fromIso)} – {fmtDate(range.toIso)} arası (ödenmiş satışlar).</p>
      <div className="mb-8"><ReportActions orders={orders} products={products} refunds={refunds} vatMonths={vat.months} range={range} /></div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
        {money.map((c) => (
          <div key={c.label} className={`${box} p-5 ${c.strong ? "border-primary/40" : ""}`}>
            <p className="text-xs text-text-light mb-1">{c.label}</p>
            <p className={`font-serif text-2xl tabular-nums ${c.tone ?? "text-text"}`}>{c.value}</p>
            <p className="mt-1 text-xs text-text-light">{c.note}</p>
          </div>
        ))}
      </div>

      <section className={`${box} mb-4`}>
        <h2 className="font-serif text-lg text-text px-6 pt-6 pb-1">Elinize geçen</h2>
        <p className="text-xs text-text-light px-6 pb-3">Brüt satıştan iadeler ve ödeme yöntemlerinin maliyeti düşülür. Ürün, üretim ve vergi giderleri dahil değildir.</p>
        <dl className="text-sm tabular-nums">
          {ledger.map((r) => (
            <div key={r.label} className="flex items-baseline justify-between gap-4 border-t border-border px-6 py-2.5">
              <dt className="text-text">{r.label}{r.note && <span className="block text-xs text-text-light">{r.note}</span>}</dt>
              <dd className={r.minus ? "text-red-700" : "text-text"}>{r.value}</dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-4 border-t border-border px-6 py-3 font-semibold">
            <dt className="text-text">Elinize geçen</dt>
            <dd className="font-serif text-xl text-text">{tl(pay.received)}</dd>
          </div>
        </dl>
      </section>

      <div className="grid grid-cols-3 gap-4 mb-8">
        {cards.map((c) => (
          <div key={c.label} className={`${box} p-5`}>
            <p className="text-xs text-text-light mb-1">{c.label}</p>
            <p className="font-serif text-2xl text-text">{c.value}</p>
          </div>
        ))}
      </div>

      <section className={`${box} overflow-hidden mb-8`}>
        <h2 className="font-serif text-xl text-text px-6 pt-6 pb-1">KDV</h2>
        <p className="text-xs text-text-light px-6 pb-4">
          Fiyatlar KDV dahil; KDV sipariş anındaki oranlarla hesaplanır. Satış sipariş ayına, iade iade ayına yazılır.
          Muhasebeciniz için ön bilgidir, resmi tutar kesilen faturalardır.
        </p>
        {!vat.months.length ? <p className="text-sm text-text-light px-6 pb-6">Bu aralıkta satış yok.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-sm tabular-nums">
            <thead><tr className="text-left text-text-light border-t border-border">
              <th className="px-6 py-3 font-medium">Ay</th>
              <th className="px-6 py-3 font-medium text-right">KDV dahil satış</th>
              <th className="px-6 py-3 font-medium text-right">KDV hariç</th>
              <th className="px-6 py-3 font-medium text-right">KDV</th>
              <th className="px-6 py-3 font-medium text-right">İadelerin KDV&apos;si</th>
              <th className="px-6 py-3 font-medium text-right">Net KDV</th>
            </tr></thead>
            <tbody>
              {vat.months.map((m) => (
                <tr key={m.month} className="border-t border-border">
                  <td className="px-6 py-2.5 text-text whitespace-nowrap">{monthLabel(m.month)}</td>
                  <td className="px-6 py-2.5 text-right text-text">{tl(m.gross)}</td>
                  <td className="px-6 py-2.5 text-right text-text">{tl(m.net)}</td>
                  <td className="px-6 py-2.5 text-right text-text">{tl(m.vat)}</td>
                  <td className="px-6 py-2.5 text-right text-red-700">{m.refundVat ? `−${tl(m.refundVat)}` : "—"}</td>
                  <td className="px-6 py-2.5 text-right font-semibold text-text">{tl(m.netVat)}</td>
                </tr>
              ))}
              {vat.months.length > 1 && (
                <tr className="border-t border-border font-semibold">
                  <td className="px-6 py-2.5 text-text">Toplam</td>
                  <td className="px-6 py-2.5 text-right text-text">{tl(vat.gross)}</td>
                  <td className="px-6 py-2.5 text-right text-text">{tl(vat.net)}</td>
                  <td className="px-6 py-2.5 text-right text-text">{tl(vat.vat)}</td>
                  <td className="px-6 py-2.5 text-right text-red-700">{vat.refundVat ? `−${tl(vat.refundVat)}` : "—"}</td>
                  <td className="px-6 py-2.5 text-right text-text">{tl(vat.netVat)}</td>
                </tr>
              )}
            </tbody>
          </table></div>
        )}
        {vat.byRate.length > 1 && (
          <p className="px-6 py-4 border-t border-border text-xs text-text-light">
            Oran bazında: {vat.byRate.map((b) => `%${b.rate}: matrah ${tl(b.net)}, KDV ${tl(b.vat)}`).join(" · ")}
          </p>
        )}
      </section>

      <div className="grid md:grid-cols-2 gap-6 mb-8">
        <section className={box}>
          <h2 className="font-serif text-lg text-text px-6 pt-6 pb-3">Durum Dağılımı</h2>
          {!statuses.length ? <p className="text-sm text-text-light px-6 pb-6">Kayıt yok.</p> : (
            <table className="w-full text-sm"><tbody>
              {statuses.map((r) => (
                <tr key={r.status} className="border-t border-border">
                  <td className="px-6 py-2.5 text-text">{STATUS_TR[r.status] ?? r.status}</td>
                  <td className="px-6 py-2.5 text-right text-text-light">{r.count}</td>
                </tr>
              ))}
            </tbody></table>
          )}
        </section>
        <section className={box}>
          <h2 className="font-serif text-lg text-text px-6 pt-6 pb-3">Ödeme Dağılımı</h2>
          {!payments.length ? <p className="text-sm text-text-light px-6 pb-6">Kayıt yok.</p> : (
            <table className="w-full text-sm"><tbody>
              {payments.map((r) => (
                <tr key={r.method} className="border-t border-border">
                  <td className="px-6 py-2.5 text-text">{r.method}</td>
                  <td className="px-6 py-2.5 text-right text-text-light">{r.count} · {tl(r.revenue)}</td>
                </tr>
              ))}
            </tbody></table>
          )}
        </section>
      </div>

      <section className={`${box} overflow-hidden mb-8`}>
        <h2 className="font-serif text-xl text-text px-6 pt-6 pb-4">Ürün Bazında Satış</h2>
        {!products.length ? <p className="text-sm text-text-light px-6 pb-6">Bu aralıkta satış yok.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="text-left text-text-light border-t border-border">
              <th className="px-6 py-3 font-medium">Ürün</th>
              <th className="px-6 py-3 font-medium text-right">Satılan Adet</th>
              <th className="px-6 py-3 font-medium text-right">Ciro</th>
              <th className="px-6 py-3 font-medium text-right">İptal Adet</th>
            </tr></thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.name} className="border-t border-border">
                  <td className="px-6 py-2.5 text-text">{p.name}</td>
                  <td className="px-6 py-2.5 text-right text-text">{p.quantity}</td>
                  <td className="px-6 py-2.5 text-right text-text">{tl(p.revenue)}</td>
                  <td className="px-6 py-2.5 text-right text-text-light">{p.cancelledQty || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>

      <section className={`${box} overflow-hidden mb-8`}>
        <h2 className="font-serif text-xl text-text px-6 pt-6 pb-1">İadeler</h2>
        <p className="text-xs text-text-light px-6 pb-4">Paranın karta geri gönderildiği güne göre.</p>
        {!refunds.length ? <p className="text-sm text-text-light px-6 pb-6">Bu aralıkta iade yok.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="text-left text-text-light border-t border-border">
              <th className="px-6 py-3 font-medium">İade tarihi</th>
              <th className="px-6 py-3 font-medium">Sipariş No</th>
              <th className="px-6 py-3 font-medium">Müşteri</th>
              <th className="px-6 py-3 font-medium">Sebep</th>
              <th className="px-6 py-3 font-medium">Onay / Banka ref.</th>
              <th className="px-6 py-3 font-medium text-right">Tutar</th>
            </tr></thead>
            <tbody>
              {refunds.map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="px-6 py-2.5 text-text-light whitespace-nowrap">{fmtDate(r.at)}</td>
                  <td className="px-6 py-2.5 font-mono text-xs">
                    <Link href={`/siparisler/${r.orderId}?from=admin`} className="text-text hover:text-primary-text underline-offset-2 hover:underline">{r.orderId.slice(0, 8)}</Link>
                  </td>
                  <td className="px-6 py-2.5 text-text">{r.customerName}</td>
                  <td className="px-6 py-2.5 text-text-light">{r.reason}</td>
                  <td className="px-6 py-2.5 font-mono text-xs text-text-light whitespace-nowrap">{r.refNum ? `${r.authCode ?? "—"} / ${r.refNum}` : "—"}</td>
                  <td className="px-6 py-2.5 text-right text-red-700 tabular-nums">−{tl(r.amount)}</td>
                </tr>
              ))}
              <tr className="border-t border-border font-semibold">
                <td className="px-6 py-2.5 text-text" colSpan={5}>Toplam</td>
                <td className="px-6 py-2.5 text-right text-red-700 tabular-nums">−{tl(s.refundTotal)}</td>
              </tr>
            </tbody>
          </table></div>
        )}
      </section>

      <section className={`${box} overflow-hidden`}>
        <h2 className="font-serif text-xl text-text px-6 pt-6 pb-4">Sipariş Listesi</h2>
        {!orders.length ? <p className="text-sm text-text-light px-6 pb-6">Bu aralıkta sipariş yok.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="text-left text-text-light border-t border-border">
              <th className="px-6 py-3 font-medium">Tarih</th>
              <th className="px-6 py-3 font-medium">Sipariş No</th>
              <th className="px-6 py-3 font-medium">Müşteri</th>
              <th className="px-6 py-3 font-medium">Durum</th>
              <th className="px-6 py-3 font-medium">Ödeme</th>
              <th className="px-6 py-3 font-medium text-right">Tutar</th>
            </tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-t border-border">
                  <td className="px-6 py-2.5 text-text-light whitespace-nowrap">{fmtDate(o.createdAt)}</td>
                  <td className="px-6 py-2.5 text-text font-mono text-xs">{o.id.slice(0, 8)}</td>
                  <td className="px-6 py-2.5 text-text">{o.customerName}</td>
                  <td className="px-6 py-2.5 text-text">{STATUS_TR[o.status] ?? o.status}</td>
                  <td className="px-6 py-2.5 text-text-light">{o.paymentMethod === "cod" ? "Kapıda" : "PayTR"}</td>
                  <td className="px-6 py-2.5 text-right text-text">{tl(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
