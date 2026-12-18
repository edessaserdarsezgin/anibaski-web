"use client";

// Kademe tablosu (kapıda tahsilat ücreti, kargo tarifesi): ilk sütun üst sınır, boş = "ve üstü".
export type TierRow = Record<string, string>;
export type TierColumn = { key: string; label: string; placeholder?: string };

const inputCls = "px-3 py-2 rounded-lg border border-border bg-bg text-sm text-text outline-none focus:border-primary transition-colors w-full tabular-nums";

export default function TierTable({ columns, rows, onChange, name }: {
  columns: TierColumn[]; rows: TierRow[]; onChange: (rows: TierRow[]) => void; name: string;
}) {
  const set = (i: number, k: string, v: string) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const empty = Object.fromEntries(columns.map((c, i) => [c.key, i === 0 ? "" : "0"]));
  return (
    <div className="flex flex-col gap-3">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-text-light">
            {columns.map((c) => <th key={c.key} className="pb-2 pr-2 font-medium">{c.label}</th>)}
            <th className="pb-2 w-10"><span className="sr-only">Sil</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {columns.map((c) => (
                <td key={c.key} className="py-1 pr-2">
                  <input aria-label={`${name} ${i + 1}. kademe: ${c.label}`} inputMode="decimal" placeholder={c.placeholder}
                    value={r[c.key] ?? ""} onChange={(e) => set(i, c.key, e.target.value)} className={inputCls} />
                </td>
              ))}
              <td className="py-1 text-right">
                <button type="button" onClick={() => onChange(rows.filter((_, j) => j !== i))} aria-label={`${name} ${i + 1}. kademeyi sil`}
                  className="size-9 rounded-lg text-text-light hover:text-red-700 hover:bg-red-50 transition-colors">×</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="text-sm text-text-light">Kademe yok.</p>}
      <div>
        <button type="button" onClick={() => onChange([...rows, empty])}
          className="px-4 py-2 border border-border bg-white hover:bg-bg text-sm font-semibold text-text rounded-full transition-colors">
          Kademe ekle
        </button>
      </div>
    </div>
  );
}

/** Kaydedildikten sonra sunucuyla aynı sıra: üst sınıra göre, boş en sonda. */
export const sortRows = (rows: TierRow[]) =>
  [...rows].sort((a, b) => (a.upTo === "" ? Infinity : Number(a.upTo.replace(",", "."))) - (b.upTo === "" ? Infinity : Number(b.upTo.replace(",", "."))));
