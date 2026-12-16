"use client";

// Üye seçimi (sunucuda çizilen listeye onay kutuları) + seçililer için Navlungo adres Excel'i.
import { createContext, useContext, useState } from "react";
import { NavlungoReportPanel, useNavlungoExport } from "../_shell/navlungoExport";

type Ctx = { ids: string[]; selected: Set<string>; toggle: (id: string) => void; setAll: (on: boolean) => void };
const SelectionCtx = createContext<Ctx | null>(null);

function useSelection(): Ctx {
  const ctx = useContext(SelectionCtx);
  if (!ctx) throw new Error("MemberSelection dışında kullanıldı");
  return ctx;
}

export function MemberSelection({ ids, children }: { ids: string[]; children: React.ReactNode }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const toggle = (id: string) => setSelected((s) => {
    const next = new Set(s);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const setAll = (on: boolean) => setSelected(on ? new Set(ids) : new Set());
  return <SelectionCtx.Provider value={{ ids, selected, toggle, setAll }}>{children}</SelectionCtx.Provider>;
}

export function MemberCheck({ id, name }: { id: string; name: string }) {
  const { selected, toggle } = useSelection();
  return (
    <input type="checkbox" checked={selected.has(id)} onChange={() => toggle(id)}
      aria-label={`${name} seç`} className="w-4 h-4 accent-primary cursor-pointer" />
  );
}

export function MemberCheckAll() {
  const { ids, selected, setAll } = useSelection();
  const all = ids.length > 0 && selected.size === ids.length;
  return (
    <input type="checkbox" checked={all} onChange={() => setAll(!all)}
      aria-label="Tüm üyeleri seç" className="w-4 h-4 accent-primary cursor-pointer" />
  );
}

export function MemberActionBar() {
  const { ids, selected, setAll } = useSelection();
  const navlungo = useNavlungoExport("/api/admin/users/navlungo-addresses");
  const all = ids.length > 0 && selected.size === ids.length;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {/* Mobilde tablo başlığı yok: tümünü seç buradan */}
        <label className="md:hidden flex items-center gap-2 text-sm text-text-light cursor-pointer">
          <input type="checkbox" checked={all} onChange={() => setAll(!all)} className="w-4 h-4 accent-primary cursor-pointer" />
          Tümünü seç
        </label>
        {selected.size > 0 && (
          <>
            <span className="text-sm font-semibold text-text">{selected.size} üye seçili</span>
            <button onClick={() => navlungo.run("addresses", { userIds: [...selected] })} disabled={navlungo.exporting !== null}
              className="px-3 py-1.5 border border-primary text-primary hover:bg-primary/10 disabled:opacity-60 text-sm font-semibold rounded-full transition-colors whitespace-nowrap">
              {navlungo.exporting ? "Hazırlanıyor…" : "Navlungo adres Excel"}
            </button>
            <button onClick={() => setAll(false)} className="text-xs text-text-light hover:text-text font-semibold">Temizle</button>
          </>
        )}
      </div>
      <NavlungoReportPanel report={navlungo.report} onClose={() => navlungo.setReport(null)} />
    </>
  );
}
