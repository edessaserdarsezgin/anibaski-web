"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import CustomSelect, { type SelectOption } from "@/components/ui/CustomSelect";
import { FEATURE_FILTERS, SORT_OPTIONS, type FeatureKey } from "@/lib/adminProductFilter";

const STATUS_OPTIONS: SelectOption[] = [
  { value: "", label: "Tüm durumlar" },
  { value: "aktif", label: "Aktif" },
  { value: "pasif", label: "Pasif" },
  { value: "kategori", label: "Kategoriyle kapanan" },
];
const SORT_SELECT: SelectOption[] = Object.entries(SORT_OPTIONS).map(([value, label]) => ({ value, label }));

type Props = {
  categories: SelectOption[];
  collections: SelectOption[];
  shown: number;
  total: number;
};

const BASE = "/admin/urunler";

export default function ProductFilters({ categories, collections, shown, total }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [resetKey, setResetKey] = useState(0); // "temizle" arama kutusunu boşaltsın

  const push = useCallback((next: URLSearchParams) => {
    router.push(next.toString() ? `${BASE}?${next}` : BASE);
  }, [router]);

  const setParam = useCallback((key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    push(next);
  }, [params, push]);

  const qTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setQDebounced = (value: string) => {
    if (qTimer.current) clearTimeout(qTimer.current);
    qTimer.current = setTimeout(() => setParam("q", value.trim()), 300);
  };

  const q = params.get("q") ?? "";
  const kat = params.get("kat") ?? "";
  const durum = params.get("durum") ?? "";
  const kol = params.get("kol") ?? "";
  const sirala = params.get("sirala") || "yeni";
  const features = (params.get("ozellik") ?? "").split(",").filter(Boolean) as FeatureKey[];

  function toggleFeature(f: FeatureKey) {
    const set = new Set(features);
    if (set.has(f)) set.delete(f); else set.add(f);
    setParam("ozellik", [...set].join(","));
  }

  const activeCount = [kat, durum, kol].filter(Boolean).length + features.length;
  const hasFilter = !!(q || activeCount || sirala !== "yeni");
  const inputCls = "px-3 py-2 rounded-lg border border-border bg-white text-sm outline-none focus:border-primary transition-colors";
  const label = "text-xs text-text-light font-semibold";

  return (
    <div className="bg-white rounded-2xl border border-border p-4 mb-6 flex flex-col gap-4">
      <div className="flex gap-2 items-end">
        <div className="flex flex-col gap-1 flex-1">
          <label htmlFor="urun-ara" className={label}>Ara</label>
          <input
            id="urun-ara"
            key={resetKey}
            type="search"
            defaultValue={q}
            placeholder="Ürün adı ya da adresi…"
            onChange={(e) => setQDebounced(e.target.value)}
            className={inputCls}
          />
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="md:hidden px-4 py-2 text-sm font-semibold text-text border border-border rounded-lg"
        >
          Filtrele{activeCount ? ` (${activeCount})` : ""}
        </button>
      </div>

      <div className={`${open ? "flex" : "hidden"} md:flex flex-col gap-4`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="flex flex-col gap-1">
            <span className={label}>Kategori</span>
            <CustomSelect value={kat} onChange={(v) => setParam("kat", v)} ariaLabel="Kategori filtresi" className={inputCls}
              options={[{ value: "", label: "Tüm kategoriler" }, ...categories]} />
          </div>
          <div className="flex flex-col gap-1">
            <span className={label}>Durum</span>
            <CustomSelect value={durum} onChange={(v) => setParam("durum", v)} ariaLabel="Durum filtresi" className={inputCls} options={STATUS_OPTIONS} />
          </div>
          <div className="flex flex-col gap-1">
            <span className={label}>Koleksiyon</span>
            <CustomSelect value={kol} onChange={(v) => setParam("kol", v)} ariaLabel="Koleksiyon filtresi" className={inputCls}
              options={[{ value: "", label: "Tüm koleksiyonlar" }, ...collections]} />
          </div>
          <div className="flex flex-col gap-1">
            <span className={label}>Sıralama</span>
            <CustomSelect value={sirala} onChange={(v) => setParam("sirala", v === "yeni" ? "" : v)} ariaLabel="Sıralama" className={inputCls} options={SORT_SELECT} />
          </div>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Özellik filtreleri">
          {(Object.keys(FEATURE_FILTERS) as FeatureKey[]).map((f) => {
            const on = features.includes(f);
            return (
              <button
                key={f}
                type="button"
                aria-pressed={on}
                onClick={() => toggleFeature(f)}
                className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${on
                  ? "bg-primary border-primary text-white"
                  : "bg-white border-border text-text hover:border-primary"}`}
              >
                {FEATURE_FILTERS[f]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
        <p className="text-sm text-text-light" aria-live="polite">
          {shown === total ? `${total} ürün` : `${total} üründen ${shown} tanesi gösteriliyor`}
        </p>
        {hasFilter && (
          <button
            type="button"
            onClick={() => { if (qTimer.current) clearTimeout(qTimer.current); setResetKey((k) => k + 1); router.push(BASE); }}
            className="px-3 py-1.5 text-sm font-semibold text-text-light hover:text-text border border-border rounded-lg transition-colors"
          >
            Filtreleri temizle
          </button>
        )}
      </div>
    </div>
  );
}
