"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/ToastProvider";
import CustomSelect, { type SelectOption } from "@/components/ui/CustomSelect";
import { FIELDS, FIELD_MAP } from "@/lib/export/fields";
import { TEMPLATE_KINDS, type ExportTemplate, type TemplateColumn } from "@/lib/export/template";
import { colName } from "@/lib/export/xlsx";

const inputCls = "px-3 py-2 rounded-lg border border-border bg-bg text-sm text-text outline-none focus:border-primary transition-colors w-full";
const labelCls = "text-sm font-semibold text-text";
const smallBtn = "px-3 py-1.5 rounded-full border border-border bg-white hover:bg-bg text-xs font-semibold text-text transition-colors disabled:opacity-40";

// Kaynak listesi: grup başlıkları seçilemez satır olarak
const SOURCE_OPTIONS: SelectOption[] = [
  { value: "", label: "Kaynak seçin" },
  { value: "text", label: "Sabit metin" },
  ...[...new Set(FIELDS.map((f) => f.group))].flatMap((g) => [
    { value: `__${g}`, label: `— ${g} —`, disabled: true },
    ...FIELDS.filter((f) => f.group === g).map((f) => ({ value: f.key, label: f.label })),
  ]),
];
const KIND_OPTIONS = Object.entries(TEMPLATE_KINDS).map(([value, label]) => ({ value, label }));
const EXTRA_OPTIONS = [0, 1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: n === 0 ? "Yok" : `${n} satır` }));
const MAX_EXTRA = 5;

const pad = (a: string[]) => [...a, ...Array(Math.max(0, MAX_EXTRA - a.length)).fill("")].slice(0, MAX_EXTRA);

export default function TemplateEditor({ initial, id }: { initial: ExportTemplate; id?: string }) {
  const router = useRouter();
  const { toast } = useToast();
  // Sabit satırlar 5'e kadar tutulur; sayı azaltılıp artırılınca yazılanlar kaybolmasın
  const [t, setT] = useState<ExportTemplate>({ ...initial, columns: initial.columns.map((c) => ({ ...c, extra: pad(c.extra) })) });
  const [openMap, setOpenMap] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [reading, setReading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof ExportTemplate>(k: K, v: ExportTemplate[K]) => setT((p) => ({ ...p, [k]: v }));
  const setCol = (i: number, patch: Partial<TemplateColumn>) =>
    setT((p) => ({ ...p, columns: p.columns.map((c, j) => (j === i ? { ...c, ...patch } : c)) }));
  const move = (i: number, d: -1 | 1) => setT((p) => {
    const cols = [...p.columns];
    [cols[i], cols[i + d]] = [cols[i + d], cols[i]];
    return { ...p, columns: cols };
  });
  const removeCol = (i: number) => setT((p) => ({ ...p, columns: p.columns.filter((_, j) => j !== i) }));
  const addCol = () => setT((p) => ({ ...p, columns: [...p.columns, { header: "", extra: pad([]), source: "" }] }));

  async function readSample(file: File) {
    setReading(true);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/admin/export-templates/parse", { method: "POST", body: fd });
    setReading(false);
    if (fileRef.current) fileRef.current.value = "";
    const j = await res.json().catch(() => null);
    if (!res.ok || !j?.rows?.length) { toast(j?.error ?? "Excel'de başlık satırı bulunamadı.", "error"); return; }
    const rows = j.rows as string[][];
    const width = Math.max(...rows.map((r) => r.length));
    setT((p) => {
      // Aynı başlıklı sütunun kaynağı ve eşlemesi korunur (örnek yeniden yüklendiğinde emek kaybolmasın)
      const byHeader = new Map(p.columns.map((c) => [c.header.trim().toLocaleLowerCase("tr-TR"), c]));
      const columns = Array.from({ length: width }, (_, i) => {
        const header = rows[0][i] ?? "";
        const prev = byHeader.get(header.trim().toLocaleLowerCase("tr-TR"));
        return { ...(prev ?? { source: "" }), header, extra: pad(rows.slice(1).map((r) => r[i] ?? "")) };
      });
      return { ...p, sheetName: j.sheetName || p.sheetName, columns };
    });
    toast(`${width} sütun okundu. Başlık altında sabit satır varsa sayısını seçin, sonra her sütunun kaynağını seçin.`);
  }

  async function save() {
    setSaving(true);
    const res = await fetch(id ? `/api/admin/export-templates/${id}` : "/api/admin/export-templates", {
      method: id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(t),
    });
    setSaving(false);
    const j = await res.json().catch(() => null);
    if (!res.ok) { toast(j?.error ?? "Kaydedilemedi.", "error"); return; }
    toast("Şablon kaydedildi.");
    if (!id) router.replace(`/admin/excel-sablonlari/${j.id}`);
    router.refresh();
  }

  async function remove() {
    if (!id || !confirm(`“${t.name}” şablonu silinsin mi?`)) return;
    const res = await fetch(`/api/admin/export-templates/${id}`, { method: "DELETE" });
    if (!res.ok) { toast("Silinemedi.", "error"); return; }
    toast("Şablon silindi.");
    router.push("/admin/excel-sablonlari");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-white rounded-2xl border border-border p-5 md:p-6 grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className={labelCls}>Şablon adı</span>
          <input value={t.name} onChange={(e) => set("name", e.target.value)} className={inputCls} placeholder="ör. Entegratör toplu fatura" maxLength={80} />
        </label>
        <div className="flex flex-col gap-1.5">
          <span className={labelCls}>Tür</span>
          <CustomSelect ariaLabel="Şablon türü" value={t.kind} options={KIND_OPTIONS} onChange={(v) => set("kind", v as ExportTemplate["kind"])} className={inputCls} />
        </div>
        <label className="flex flex-col gap-1.5">
          <span className={labelCls}>Sayfa adı</span>
          <input value={t.sheetName} onChange={(e) => set("sheetName", e.target.value)} className={inputCls} maxLength={31} />
        </label>
        <fieldset className="flex flex-col gap-2 sm:col-span-2">
          <legend className={`${labelCls} mb-1.5`}>Satır yapısı</legend>
          {([
            ["order", "Sipariş başına bir satır", "Kargo gönderisi gibi: her sipariş tek satır."],
            ["line", "Kalem başına bir satır", "Fatura gibi: her ürün ayrı satır; kargo ücreti ve kapıda ödeme bedeli de ayrı kalem olur."],
          ] as const).map(([v, title, hint]) => (
            <label key={v} className="flex items-start gap-2.5 text-sm cursor-pointer">
              <input type="radio" name="rowMode" checked={t.rowMode === v} onChange={() => set("rowMode", v)} className="mt-0.5 size-4 accent-primary" />
              <span><span className="font-semibold text-text">{title}</span> <span className="text-text-light">· {hint}</span></span>
            </label>
          ))}
        </fieldset>
        <div className="flex flex-col gap-1.5">
          <span className={labelCls}>Başlığın altındaki sabit satırlar</span>
          <CustomSelect ariaLabel="Başlık altı sabit satır sayısı" value={String(t.extraRows)} options={EXTRA_OPTIONS} onChange={(v) => set("extraRows", Number(v))} className={inputCls} />
          <span className="text-xs text-text-light">Navlungo&apos;daki “Bu satırı silmeyiniz” açıklama satırı gibi; veriler bunların altından başlar.</span>
        </div>
        <label className="flex items-center gap-2.5 text-sm text-text self-end pb-2 cursor-pointer">
          <input type="checkbox" checked={t.isActive} onChange={(e) => set("isActive", e.target.checked)} className="size-4 accent-primary" />
          Siparişler&apos;de seçilebilsin
        </label>
      </section>

      <section className="bg-white rounded-2xl border border-border p-5 md:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg text-text">Sütunlar</h2>
            <p className="mt-1 text-sm text-text-light">Entegratörün örnek Excel&apos;ini yüklerseniz başlıklar ve sabit satırlar oradan okunur; siz yalnız her sütunun kaynağını seçersiniz.</p>
          </div>
          <input ref={fileRef} type="file" accept=".xlsx" className="sr-only" id="sample-xlsx"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) readSample(f); }} />
          <label htmlFor="sample-xlsx" className={`${smallBtn} cursor-pointer ${reading ? "opacity-60 pointer-events-none" : ""}`}>
            {reading ? "Okunuyor…" : "Örnek Excel yükle"}
          </label>
        </div>

        <ol className="flex flex-col gap-3">
          {t.columns.map((c, i) => {
            const field = FIELD_MAP.get(c.source);
            return (
              <li key={i} className="rounded-xl border border-border p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-text-light tabular-nums">Sütun {colName(i)}</span>
                  <span className="flex gap-1.5">
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className={smallBtn} aria-label={`${colName(i)} sütununu sola taşı`}>←</button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === t.columns.length - 1} className={smallBtn} aria-label={`${colName(i)} sütununu sağa taşı`}>→</button>
                    <button type="button" onClick={() => removeCol(i)} className={`${smallBtn} hover:text-red-700`} aria-label={`${colName(i)} sütununu sil`}>Sil</button>
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-text-light">Başlık</span>
                    <input value={c.header} onChange={(e) => setCol(i, { header: e.target.value })} className={inputCls} />
                  </label>
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-text-light">Kaynak</span>
                    <CustomSelect ariaLabel={`${colName(i)} sütununun kaynağı`} value={c.source} options={SOURCE_OPTIONS}
                      onChange={(v) => setCol(i, { source: v })} className={inputCls} />
                  </div>
                  {Array.from({ length: t.extraRows }, (_, r) => (
                    <label key={r} className="flex flex-col gap-1 sm:col-span-2">
                      <span className="text-xs text-text-light">{r + 2}. satır (sabit)</span>
                      <input value={c.extra[r] ?? ""} onChange={(e) => setCol(i, { extra: c.extra.map((x, k) => (k === r ? e.target.value : x)) })} className={inputCls} />
                    </label>
                  ))}
                  {c.source === "text" && (
                    <label className="flex flex-col gap-1 sm:col-span-2">
                      <span className="text-xs text-text-light">Sabit metin · {"{ref}"} gibi alan yer tutucuları sipariş bilgisiyle doldurulur</span>
                      <input value={c.text ?? ""} onChange={(e) => setCol(i, { text: e.target.value })} className={inputCls} placeholder="ör. 2  ya da  AnıBaskı sipariş #{ref}" />
                    </label>
                  )}
                  {field?.hint && <p className="text-xs text-text-light sm:col-span-2">{field.hint}</p>}
                </div>
                <div>
                  <button type="button" onClick={() => setOpenMap(openMap === i ? null : i)} className="text-xs font-semibold text-primary-text hover:underline" aria-expanded={openMap === i}>
                    Değer eşleme{c.map?.length ? ` (${c.map.length})` : ""}
                  </button>
                  {openMap === i && (
                    <div className="mt-2 flex flex-col gap-2">
                      <p className="text-xs text-text-light">Değer soldakine eşitse sağdakiyle değiştirilir. Ör. ödeme yöntemi: kart → 0, kapida → 1.</p>
                      {(c.map ?? []).map((m, k) => (
                        <div key={k} className="flex items-center gap-2">
                          <input aria-label="Değer" value={m.from} onChange={(e) => setCol(i, { map: c.map!.map((x, n) => (n === k ? { ...x, from: e.target.value } : x)) })} className={inputCls} placeholder="değer" />
                          <span aria-hidden="true" className="text-text-light">→</span>
                          <input aria-label="Yerine yazılacak" value={m.to} onChange={(e) => setCol(i, { map: c.map!.map((x, n) => (n === k ? { ...x, to: e.target.value } : x)) })} className={inputCls} placeholder="yazılacak" />
                          <button type="button" onClick={() => setCol(i, { map: c.map!.filter((_, n) => n !== k) })} className={smallBtn} aria-label="Eşlemeyi sil">×</button>
                        </div>
                      ))}
                      <div><button type="button" onClick={() => setCol(i, { map: [...(c.map ?? []), { from: "", to: "" }] })} className={smallBtn}>Eşleme ekle</button></div>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        <div><button type="button" onClick={addCol} className={smallBtn}>Sütun ekle</button></div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={saving}
          className="px-5 py-2.5 rounded-lg bg-primary text-white text-sm font-semibold disabled:opacity-50 hover:bg-primary-hover transition-colors">
          {saving ? "Kaydediliyor…" : id ? "Değişiklikleri kaydet" : "Şablonu kaydet"}
        </button>
        {id && <button type="button" onClick={remove} className="text-sm font-semibold text-red-700 hover:underline">Şablonu sil</button>}
      </div>
    </div>
  );
}
