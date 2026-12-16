import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import {
  parseDonem, donemToFromIso, donemToPrevIso,
  fetchDashboardData, aggregateKpis, expiringCoupons,
} from "@/lib/adminStats";
import { getAdminWorkCounts } from "@/lib/adminWork";
import { isAiStudioEnabled } from "@/lib/aiStudio";
import DonemSecici from "./istatistik/DonemSecici";
import TrendChart from "./_dashboard/TrendChart";
import {
  StatCard, WorkQueue, OtherWork, TopProducts, AiActivityCard,
  MarketingCard, AttentionCard, RecentActivity,
} from "./_dashboard/cards";

export const metadata = { title: "Genel Bakış | Admin" };

const tl = (n: number) => `${n.toLocaleString("tr-TR", { maximumFractionDigits: 0 })} ₺`;

type Props = { searchParams: Promise<{ donem?: string }> };

export default async function AdminPage({ searchParams }: Props) {
  noStore();
  const { donem: raw } = await searchParams;
  const donem = parseDonem(raw);
  const fromIso = donemToFromIso(donem);
  const prevFromIso = donemToPrevIso(donem, fromIso);

  const [data, work, aiEnabled] = await Promise.all([
    fetchDashboardData(fromIso, prevFromIso),
    getAdminWorkCounts(),
    isAiStudioEnabled(),
  ]);
  const kpi = aggregateKpis(data.current, data.previous);
  const coupons = expiringCoupons(data.coupons);
  // Bilinçli pasife alınan ürünler iş değildir; satışta olup görseli olmayan iştir
  const noImageActive = data.attention.filter((p) => p.isActive !== false).length;
  const now = new Date().getTime(); // sunucu bileşeni: istek başına bir kez

  const orderSeries = data.series30.map((s) => s.count);
  const revenueSeries = data.series30.map((s) => s.total);
  const avgBasketSeries = data.series30.map((s) => (s.count ? s.total / s.count : 0));

  const today = new Date().toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Istanbul" });

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="font-serif text-3xl text-text">Genel Bakış</h1>
        <p className="mt-1 text-sm text-text-light first-letter:uppercase">{today}</p>
      </header>

      {/* Bugün yapılacaklar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <div className="lg:col-span-2">
          <WorkQueue counts={work} orders={data.queue} now={now} />
        </div>
        <OtherWork rows={[
          { label: "Cevap bekleyen soru", zero: "Cevap bekleyen soru yok", count: work.unansweredQuestions, href: "/admin/soru-cevap" },
          { label: "Süresi dolan ya da dolacak kupon", zero: "Süresi dolacak kupon yok", count: coupons.length, href: "/admin/indirim" },
          { label: "Görseli olmayan satıştaki ürün", zero: "Tüm ürünlerin görseli var", count: noImageActive, href: "/admin/urunler?durum=aktif" },
        ]} />
      </div>

      {/* Satış özeti */}
      <section aria-labelledby="sales-title" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="sales-title" className="font-serif text-xl text-text">Satışlar</h2>
          <DonemSecici active={donem} />
        </div>
        <div className={`grid grid-cols-2 gap-4 ${aiEnabled ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
          <StatCard label="Sipariş" value={String(kpi.count)} delta={kpi.countDelta} series={orderSeries} />
          <StatCard label="Ciro" value={tl(kpi.revenue)} delta={kpi.revenueDelta} series={revenueSeries}
            note={data.refunds.count > 0 && (
              <Link href="/admin/raporlar" className="hover:text-text">
                <span className="text-red-700 font-semibold">İadeler −{tl(data.refunds.total)}</span> · Net {tl(kpi.revenue - data.refunds.total)}
              </Link>
            )} />
          <div className={aiEnabled ? "" : "col-span-2 lg:col-span-1"}>
            <StatCard label="Ortalama sepet" value={tl(kpi.avg)} delta={kpi.avgDelta} series={avgBasketSeries} />
          </div>
          {aiEnabled && <StatCard label="AI işlem" value={String(data.ai.total)} />}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-border p-5 md:p-6">
            <h3 className="font-serif text-lg text-text mb-4">Son 30 gün</h3>
            <TrendChart data={data.series30} />
            <div className="flex gap-4 mt-2 text-xs text-text-light">
              <span><span className="inline-block w-3 h-1.5 bg-primary rounded-sm align-middle" /> Ciro</span>
              <span><span className="inline-block w-3 h-3 bg-accent/60 rounded-sm align-middle" /> Sipariş</span>
            </div>
          </div>
          <TopProducts items={data.topProducts} />
        </div>
      </section>

      {/* Mağaza durumu */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <RecentActivity orders={data.recent} />
        <MarketingCard campaigns={data.campaigns} coupons={coupons} />
        <div className="flex flex-col gap-4">
          <AttentionCard products={data.attention} />
          {aiEnabled && <AiActivityCard ai={data.ai} />}
        </div>
      </div>
    </div>
  );
}
