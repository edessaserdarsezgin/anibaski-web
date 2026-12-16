"use client";

// Navlungo Excel indirme + sonuç kutusu — Siparişler ve Üyeler sayfalarının ortak parçası.
// Sunucu dosyayı döner; uyarılar ve dışarıda kalanlar X-Export-Warnings başlığında gelir.
import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";

export type NavlungoKind = "addresses" | "posts";
export type NavlungoReport = {
  kind: NavlungoKind;
  count: number;
  warnings: { ref: string; messages: string[] }[];
  skipped: { ref: string; reason: string }[];
};

export function useNavlungoExport(url: string) {
  const { toast } = useToast();
  const [exporting, setExporting] = useState<NavlungoKind | null>(null);
  const [report, setReport] = useState<NavlungoReport | null>(null);

  async function run(kind: NavlungoKind, body: Record<string, unknown>) {
    setExporting(kind);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, kind }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        toast(err?.error ?? "Excel oluşturulamadı.", "error");
        if (err?.skipped) setReport({ kind, count: 0, warnings: [], skipped: err.skipped });
        return;
      }
      const r = JSON.parse(decodeURIComponent(res.headers.get("X-Export-Warnings") ?? "%7B%7D")) as NavlungoReport;
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "navlungo.xlsx";
      const href = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = href; a.download = name; a.click();
      URL.revokeObjectURL(href);
      setReport(r);
      toast(`${r.count} ${kind === "addresses" ? "adres" : "gönderi"} Excel'e aktarıldı${r.warnings.length ? `, ${r.warnings.length} kayıtta eksik var` : ""}.`);
    } finally {
      setExporting(null);
    }
  }

  return { exporting, report, setReport, run };
}

/** Uyarı/dışarıda kalan yoksa hiçbir şey çizmez. refPrefix: sipariş kodları için "#". */
export function NavlungoReportPanel({ report, onClose, refPrefix = "" }: { report: NavlungoReport | null; onClose: () => void; refPrefix?: string }) {
  if (!report || (!report.warnings.length && !report.skipped.length)) return null;
  const isAddr = report.kind === "addresses";
  return (
    <div role="status" className="mb-4 bg-white border border-border rounded-xl px-4 py-3 text-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold text-text">Navlungo {isAddr ? "adres" : "gönderi"} Excel&apos;i: {report.count} {isAddr ? "adres" : "sipariş"} aktarıldı</p>
        <button onClick={onClose} className="text-xs text-text-light hover:text-text font-semibold">Kapat</button>
      </div>
      {report.warnings.length > 0 && (
        <>
          <p className="mt-2 text-text-light">{isAddr
            ? "Bu adreslerde eksik var, yüklemeden önce Excel'de tamamla:"
            : "Bu siparişlerde eksik var. Desi boşsa siparişe elle desi girip Excel'i yeniden indir, diğer eksikleri Excel'de tamamla:"}</p>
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
