"use client";

// Excel indirme + sonuç kutusu — Siparişler (şablonla dışa aktarma) ve Üyeler (Navlungo adres) ortak parçası.
// Sunucu dosyayı döner; uyarılar ve dışarıda kalanlar X-Export-Warnings başlığında gelir.
import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";

export type ExportReport = {
  title: string;
  /** "sipariş", "adres" … */
  unit: string;
  count: number;
  warnings: { ref: string; messages: string[] }[];
  skipped: { ref: string; reason: string }[];
};

export function useExcelExport(url: string) {
  const { toast } = useToast();
  const [exporting, setExporting] = useState(false);
  const [report, setReport] = useState<ExportReport | null>(null);

  async function run(body: Record<string, unknown>) {
    setExporting(true);
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        toast(err?.error ?? "Excel oluşturulamadı.", "error");
        if (err?.skipped) setReport({ title: "Excel", unit: "kayıt", count: 0, warnings: [], skipped: err.skipped });
        return;
      }
      const r = JSON.parse(decodeURIComponent(res.headers.get("X-Export-Warnings") ?? "%7B%7D")) as ExportReport;
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "aktarim.xlsx";
      const href = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = href; a.download = name; a.click();
      URL.revokeObjectURL(href);
      setReport(r);
      toast(`${r.count} ${r.unit} Excel'e aktarıldı${r.warnings.length ? `, ${r.warnings.length} kayıtta eksik var` : ""}.`);
    } finally {
      setExporting(false);
    }
  }

  return { exporting, report, setReport, run };
}

/** Uyarı/dışarıda kalan yoksa hiçbir şey çizmez. refPrefix: sipariş kodları için "#". */
export function ExportReportPanel({ report, onClose, refPrefix = "" }: { report: ExportReport | null; onClose: () => void; refPrefix?: string }) {
  if (!report || (!report.warnings.length && !report.skipped.length)) return null;
  return (
    <div role="status" className="mb-4 bg-white border border-border rounded-xl px-4 py-3 text-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold text-text">{report.title}: {report.count} {report.unit} aktarıldı</p>
        <button onClick={onClose} className="text-xs text-text-light hover:text-text font-semibold">Kapat</button>
      </div>
      {report.warnings.length > 0 && (
        <>
          <p className="mt-2 text-text-light">Bu kayıtlarda eksik var. Desi boşsa siparişe elle desi girip Excel&apos;i yeniden indirin; diğer eksikleri yüklemeden önce Excel&apos;de tamamlayın:</p>
          <ul className="mt-1 flex flex-col gap-1">
            {report.warnings.map((w, i) => (
              <li key={`${w.ref}-${i}`}><span className="font-semibold text-text">{refPrefix}{w.ref}</span> <span className="text-text-light">{w.messages.join(" · ")}</span></li>
            ))}
          </ul>
        </>
      )}
      {report.skipped.length > 0 && (
        <p className="mt-2 text-text-light">Aktarılmadı: {report.skipped.map((s) => `${refPrefix}${s.ref} (${s.reason})`).join(", ")}</p>
      )}
    </div>
  );
}
