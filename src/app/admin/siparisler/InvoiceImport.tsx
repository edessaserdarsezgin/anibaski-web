"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/ToastProvider";
import CustomSelect from "@/components/ui/CustomSelect";
import { colName } from "@/lib/export/xlsx";
import type { InvoiceImportResult } from "@/lib/invoices";

// Entegratör portalından indirilen "kesilen faturalar" Excel'i → fatura numaraları siparişlere yazılır.
// Admin sipariş kodu ve fatura no sütununu seçer; önce önizleme, sonra kaydet.

const selCls = "rounded-lg border border-border bg-white text-text text-sm px-2.5 py-1.5";

/** Başlık satırından tahmin: "fatura no" / "tarih" / "sipariş|açıklama|not" */
function guess(header: string[]) {
  const h = header.map((x) => x.toLocaleLowerCase("tr"));
  const find = (re: RegExp) => h.findIndex((x) => re.test(x));
  const num = find(/fatura\s*(no|numara)|belge\s*no|ettn/);
  return {
    numberCol: num >= 0 ? num : find(/fatura/),
    orderCol: find(/sipariş|siparis|açıklama|aciklama|not/),
    dateCol: find(/tarih/),
  };
}

export default function InvoiceImport() {
  const router = useRouter();
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [head, setHead] = useState<string[][] | null>(null);
  const [total, setTotal] = useState(0);
  const [orderCol, setOrderCol] = useState("");
  const [numberCol, setNumberCol] = useState("");
  const [dateCol, setDateCol] = useState("");
  const [startRow, setStartRow] = useState("1");
  const [result, setResult] = useState<InvoiceImportResult | null>(null);
  const [busy, setBusy] = useState(false);

  async function post(f: File, extra: Record<string, string> = {}) {
    const fd = new FormData();
    fd.append("file", f);
    for (const [k, v] of Object.entries(extra)) fd.append(k, v);
    setBusy(true);
    const res = await fetch("/api/admin/orders/invoices", { method: "POST", body: fd });
    setBusy(false);
    const body = await res.json().catch(() => null);
    if (!res.ok) { toast(body?.error ?? "Excel okunamadı.", "error"); return null; }
    return body;
  }

  async function pick(f: File | null) {
    setFile(f); setHead(null); setResult(null);
    if (!f) return;
    const body = await post(f);
    if (!body) return;
    setHead(body.head); setTotal(body.total);
    const g = guess(body.head[0] ?? []);
    setOrderCol(g.orderCol >= 0 ? String(g.orderCol) : "");
    setNumberCol(g.numberCol >= 0 ? String(g.numberCol) : "");
    setDateCol(g.dateCol >= 0 ? String(g.dateCol) : "");
  }

  const columns = () => JSON.stringify({
    orderCol: Number(orderCol), numberCol: Number(numberCol),
    dateCol: dateCol === "" ? null : Number(dateCol), startRow: Number(startRow),
  });

  async function preview() {
    if (!file) return;
    const body = await post(file, { columns: columns() });
    if (body) setResult(body.result);
  }

  async function apply() {
    if (!file || !result?.matches.length) return;
    const body = await post(file, { columns: columns(), apply: "1" });
    if (!body) return;
    toast(`${body.written} siparişe fatura no yazıldı.`);
    setFile(null); setHead(null); setResult(null);
    router.refresh();
  }

  const width = Math.max(0, ...(head ?? []).map((r) => r.length));
  const colOptions = Array.from({ length: width }, (_, i) => ({
    value: String(i),
    label: `${colName(i)}${head?.[0]?.[i] ? ` · ${head[0][i].slice(0, 24)}` : ""}`,
  }));
  const ready = orderCol !== "" && numberCol !== "" && orderCol !== numberCol;

  return (
    <details className="group bg-white rounded-2xl border border-border mb-6">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-text">
        <span>Kesilen faturaları içe aktar <span className="font-normal text-text-light">(entegratör portalının Excel listesi)</span></span>
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true" className="text-text-light transition-transform group-open:rotate-180"><path d="m5 8 5 5 5-5" /></svg>
      </summary>
      <div className="px-4 pb-4 flex flex-col gap-4 text-sm">
        <p className="text-text-light max-w-prose">
          Portalda kesilen faturaları .xlsx olarak indirip yükleyin. Sipariş kodu (makbuz no, ör. EBC6EA94) faturanın açıklama ya da sipariş no alanında geçmeli.
          Eşleşen siparişlere fatura no ve tarih yazılır; başka numarası olan siparişin üzerine yazılmaz. Dosya saklanmaz.
        </p>
        <input type="file" accept=".xlsx" onChange={(e) => pick(e.target.files?.[0] ?? null)}
          className="text-sm file:mr-3 file:px-3 file:py-1.5 file:rounded-full file:border file:border-border file:bg-white file:text-text file:font-semibold" />

        {head && (
          <>
            <div className="overflow-x-auto border border-border rounded-lg">
              <table className="text-xs">
                <thead className="bg-bg text-text-light">
                  <tr>
                    <th scope="col" className="px-2 py-1 text-left font-semibold">Satır</th>
                    {Array.from({ length: width }, (_, i) => <th key={i} scope="col" className="px-2 py-1 text-left font-semibold">{colName(i)}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {head.map((r, ri) => (
                    <tr key={ri} className={`border-t border-border ${ri < Number(startRow) ? "text-text-light" : "text-text"}`}>
                      <td className="px-2 py-1 tabular-nums">{ri + 1}</td>
                      {Array.from({ length: width }, (_, i) => <td key={i} className="px-2 py-1 whitespace-nowrap max-w-[200px] truncate">{r[i] ?? ""}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-text-light">Dosyada {total} satır var; ilk 8 satır gösteriliyor.</p>

            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs text-text-light font-semibold">Sipariş kodu sütunu</span>
                <CustomSelect value={orderCol} onChange={(v) => { setOrderCol(v); setResult(null); }} ariaLabel="Sipariş kodu sütunu" className={selCls} options={[{ value: "", label: "Seçin" }, ...colOptions]} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-text-light font-semibold">Fatura no sütunu</span>
                <CustomSelect value={numberCol} onChange={(v) => { setNumberCol(v); setResult(null); }} ariaLabel="Fatura no sütunu" className={selCls} options={[{ value: "", label: "Seçin" }, ...colOptions]} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-text-light font-semibold">Fatura tarihi sütunu</span>
                <CustomSelect value={dateCol} onChange={(v) => { setDateCol(v); setResult(null); }} ariaLabel="Fatura tarihi sütunu" className={selCls} options={[{ value: "", label: "Yok (bugün)" }, ...colOptions]} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-text-light font-semibold">Başlık satırı</span>
                <CustomSelect value={startRow} onChange={(v) => { setStartRow(v); setResult(null); }} ariaLabel="Başlık satırı sayısı" className={selCls}
                  options={[0, 1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: n === 0 ? "Yok" : `İlk ${n} satır` }))} />
              </label>
              <button onClick={preview} disabled={!ready || busy}
                className="px-4 py-1.5 border border-primary text-primary hover:bg-primary/10 disabled:opacity-50 font-semibold rounded-full transition-colors">
                {busy && !result ? "Okunuyor…" : "Eşleştir"}
              </button>
            </div>
          </>
        )}

        {result && (
          <div className="flex flex-col gap-3 border-t border-border pt-3">
            <p className="text-text">
              <strong>{result.matches.length}</strong> siparişe yazılacak
              {result.same > 0 && <span className="text-text-light"> · {result.same} zaten aynı numarayla kayıtlı</span>}
            </p>
            {result.matches.length > 0 && (
              <ul className="text-xs text-text grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-0.5 max-h-48 overflow-y-auto">
                {result.matches.map((m) => (
                  <li key={m.orderId} className="tabular-nums"><span className="font-mono">#{m.ref}</span> → {m.number}{m.date ? ` · ${new Date(`${m.date}T12:00:00`).toLocaleDateString("tr-TR")}` : ""}</li>
                ))}
              </ul>
            )}
            {result.conflicts.length > 0 && (
              <div className="text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-lg px-3 py-2">
                <p className="font-semibold mb-1">Başka numarası olan {result.conflicts.length} sipariş atlanacak (gerekirse siparişten elle düzeltin):</p>
                {result.conflicts.slice(0, 20).map((c) => <p key={c.ref}><span className="font-mono">#{c.ref}</span>: kayıtlı {c.current}, listede {c.incoming}</p>)}
              </div>
            )}
            {result.unmatched.length > 0 && (
              <div className="text-xs bg-bg border border-border text-text-light rounded-lg px-3 py-2">
                <p className="font-semibold text-text mb-1">Eşleşmeyen {result.unmatched.length} satır:</p>
                {result.unmatched.slice(0, 20).map((u) => <p key={u.row}>Satır {u.row}: {u.code ? `"${u.code.slice(0, 40)}"` : "—"} ({u.reason})</p>)}
                {result.unmatched.length > 20 && <p>… ve {result.unmatched.length - 20} satır daha</p>}
              </div>
            )}
            <div>
              <button onClick={apply} disabled={!result.matches.length || busy}
                className="px-4 py-1.5 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white font-semibold rounded-full transition-colors">
                {busy ? "Kaydediliyor…" : `Kaydet (${result.matches.length})`}
              </button>
            </div>
          </div>
        )}
      </div>
    </details>
  );
}
