"use client";

// Hızlı arama (Ctrl/⌘+K): sayfaya git, sipariş ya da ürün ara.
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { NAV_ITEMS } from "./nav";

type Cmd = { id: string; label: string; hint?: string; icon?: React.ReactNode; href: string };

const norm = (s: string) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i");

export const OPEN_EVENT = "admin:open-search";

export default function CommandPalette() {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const open = () => {
      setQuery(""); setIndex(0);
      dialogRef.current?.showModal();
      inputRef.current?.focus();
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); open(); }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, open);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener(OPEN_EVENT, open); };
  }, []);

  const commands = useMemo<Cmd[]>(() => {
    const q = query.trim();
    const nq = norm(q);
    const pages: Cmd[] = NAV_ITEMS
      .filter((it) => !nq || norm(`${it.label} ${it.keywords ?? ""}`).includes(nq))
      .map((it) => ({ id: it.href, label: it.label, icon: it.icon, href: it.href }));
    if (!q) return pages;
    // Makbuz no = sipariş id'sinin onaltılık ön eki; öyle görünüyorsa önce numarayla ara
    const looksLikeReceipt = /^#?[0-9a-f]{4,}$/i.test(q.replace(/\s/g, ""));
    const enc = encodeURIComponent(q);
    const searches: Cmd[] = [
      { id: "s-makbuz", label: `Sipariş no: “${q}”`, hint: "Siparişler", href: `/admin/siparisler?q=${enc}` },
      { id: "s-isim", label: `Müşteri adı: “${q}”`, hint: "Siparişler", href: `/admin/siparisler?q=${enc}&sf=isim` },
      { id: "s-urun", label: `Ürün: “${q}”`, hint: "Ürünler", href: `/admin/urunler?q=${enc}` },
      { id: "s-uye", label: `Üye: “${q}”`, hint: "Üyeler", href: `/admin/uyeler?q=${enc}` },
    ];
    if (!looksLikeReceipt) searches.push(searches.shift()!);
    return [...pages, ...searches];
  }, [query]);

  const go = (c: Cmd | undefined) => {
    if (!c) return;
    dialogRef.current?.close();
    router.push(c.href);
  };

  const onInputKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setIndex((i) => Math.min(i + 1, commands.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); go(commands[index]); }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="Hızlı arama"
      onClick={(e) => { if (e.target === dialogRef.current) dialogRef.current?.close(); }}
      className="m-0 mx-auto mt-[12vh] w-[min(36rem,calc(100vw-2rem))] max-h-[70vh] rounded-2xl border border-border bg-white p-0 text-text shadow-xl backdrop:bg-text/30"
    >
      <div className="flex items-center gap-3 border-b border-border px-4">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" className="text-text-light shrink-0" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setIndex(0); }}
          onKeyDown={onInputKey}
          placeholder="Sayfa, sipariş no, müşteri ya da ürün…"
          aria-label="Ara"
          aria-controls="admin-cmd-list"
          aria-activedescendant={commands[index] ? `cmd-${commands[index].id}` : undefined}
          role="combobox"
          aria-expanded="true"
          className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-text-light"
        />
        <kbd className="hidden sm:inline text-xs text-text-light border border-border rounded px-1.5 py-0.5">Esc</kbd>
      </div>
      <ul id="admin-cmd-list" role="listbox" className="max-h-[calc(70vh-3.5rem)] overflow-y-auto p-2">
        {commands.map((c, i) => (
          <li key={c.id} id={`cmd-${c.id}`} role="option" aria-selected={i === index}>
            <button
              type="button"
              tabIndex={-1}
              onMouseMove={() => setIndex(i)}
              onClick={() => go(c)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm ${i === index ? "bg-primary/10 text-primary-text" : "text-text"}`}
            >
              <span className="text-text-light">{c.icon ?? <span className="block w-[18px]" />}</span>
              <span className="flex-1 truncate font-semibold">{c.label}</span>
              {c.hint && <span className="text-xs text-text-light">{c.hint}</span>}
            </button>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
