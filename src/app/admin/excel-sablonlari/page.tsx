import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { listTemplates } from "@/lib/export/store";
import { TEMPLATE_KINDS } from "@/lib/export/template";
import { PageHeader, EmptyState } from "../_shell/ui";

export const metadata = { title: "Excel Şablonları | Admin" };

const btn = "px-4 py-2 rounded-full text-sm font-semibold transition-colors whitespace-nowrap";

export default async function ExcelSablonlariPage() {
  noStore();
  const templates = await listTemplates();

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Excel Şablonları"
        meta="Fatura entegratörü, kargo firması gibi yerlere toplu yüklenecek Excel'in düzeni. Siparişler'de siparişleri seçip şablonla indirirsiniz."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/excel-sablonlari/yeni" className={`${btn} bg-primary hover:bg-primary-hover text-white`}>Yeni şablon</Link>
            <Link href="/admin/excel-sablonlari/yeni?hazir=invoice" className={`${btn} border border-border bg-white hover:bg-bg text-text`}>Örnek fatura şablonundan</Link>
            <Link href="/admin/excel-sablonlari/yeni?hazir=navlungo" className={`${btn} border border-border bg-white hover:bg-bg text-text`}>Navlungo şablonundan</Link>
          </div>
        }
      />
      {templates.length === 0 ? (
        <EmptyState card>Henüz şablon yok. Entegratörünüzün örnek Excel&apos;ini yükleyerek ya da hazır şablonlardan biriyle başlayın.</EmptyState>
      ) : (
        <ul className="bg-white rounded-2xl border border-border divide-y divide-border">
          {templates.map((t) => (
            <li key={t.id}>
              <Link href={`/admin/excel-sablonlari/${t.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-4 hover:bg-bg transition-colors">
                <span className="min-w-0">
                  <span className="block font-semibold text-text">{t.name}</span>
                  <span className="block text-xs text-text-light">
                    {TEMPLATE_KINDS[t.kind]} · {t.rowMode === "line" ? "kalem başına satır" : "sipariş başına satır"} · {t.columns.length} sütun · sayfa “{t.sheetName}”
                  </span>
                </span>
                {!t.isActive && <span className="text-xs font-semibold text-text-light border border-border rounded-full px-2 py-0.5">Pasif</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
