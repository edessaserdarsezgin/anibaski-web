"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_GROUPS, isActive, type BadgeKey } from "./_shell/nav";
import CommandPalette, { OPEN_EVENT } from "./_shell/CommandPalette";

export type NavBadges = Partial<Record<BadgeKey, number>>;

const openSearch = () => window.dispatchEvent(new Event(OPEN_EVENT));

const SearchIcon = (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
);

function NavLinks({ pathname, badges }: { pathname: string; badges: NavBadges }) {
  return (
    <nav aria-label="Yönetim menüsü" className="flex-1 overflow-y-auto px-3 pb-4">
      {NAV_GROUPS.map((group, gi) => (
        <div key={group.label ?? gi} className={gi ? "mt-5" : "mt-1"}>
          {group.label && (
            <p className="px-3 mb-1 text-xs font-semibold text-secondary">{group.label}</p>
          )}
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const active = isActive(item.href, pathname);
              const count = item.badge ? badges[item.badge] ?? 0 : 0;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                      active ? "bg-primary/10 text-primary-text" : "text-text-light hover:bg-bg hover:text-text"
                    }`}
                  >
                    <span className={active ? "text-primary-text" : "text-secondary"}>{item.icon}</span>
                    <span className="flex-1 truncate">{item.label}</span>
                    {count > 0 && (
                      <span className="min-w-6 rounded-full bg-primary px-1.5 py-0.5 text-center text-xs font-bold text-white tabular-nums">
                        {count}
                        <span className="sr-only"> bekleyen</span>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function SearchButton() {
  return (
    <button
      type="button"
      onClick={openSearch}
      className="mx-3 my-3 flex items-center gap-3 rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text-light hover:text-text transition-colors"
    >
      {SearchIcon}
      <span className="flex-1 text-left">Ara…</span>
      <kbd className="text-xs border border-border rounded px-1.5 bg-white">Ctrl K</kbd>
    </button>
  );
}

function Logo({ size }: { size: "lg" | "md" }) {
  return (
    <Link href="/" className={`font-serif text-text ${size === "lg" ? "text-xl" : "text-lg"}`}>
      Anı<span className="text-primary-text">Baskı</span>
      <span className="ml-2 font-sans text-xs text-text-light">Yönetim</span>
    </Link>
  );
}

export default function AdminNav({ email, badges }: { email: string; badges: NavBadges }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Sayfa değişince drawer kapat
  useEffect(() => { setOpen(false); }, [pathname]);

  return (
    <>
      <CommandPalette />

      {/* Masaüstü kenar menü */}
      <aside className="hidden md:flex sticky top-0 h-screen w-60 bg-white border-r border-border flex-col shrink-0 print:hidden">
        <div className="px-6 h-16 flex items-center border-b border-border shrink-0">
          <Logo size="lg" />
        </div>
        <SearchButton />
        <NavLinks pathname={pathname} badges={badges} />
        <div className="px-6 py-4 border-t border-border shrink-0">
          <p className="text-xs text-text-light truncate">{email}</p>
        </div>
      </aside>

      {/* Mobil üst çubuk */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-40 h-14 bg-white border-b border-border flex items-center px-2 gap-1 print:hidden">
        <button
          onClick={() => setOpen(true)}
          className="relative p-3 rounded-lg hover:bg-bg transition-colors text-text"
          aria-label="Menüyü aç"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          {(badges.orders ?? 0) + (badges.questions ?? 0) > 0 && (
            <span className="absolute top-2 right-2 size-2 rounded-full bg-primary" aria-hidden="true" />
          )}
        </button>
        <div className="flex-1"><Logo size="md" /></div>
        <button onClick={openSearch} className="p-3 rounded-lg hover:bg-bg transition-colors text-text" aria-label="Ara">
          {SearchIcon}
        </button>
      </header>

      {/* Mobil çekmece arka planı */}
      {open && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/40" onClick={() => setOpen(false)} />
      )}

      {/* Mobil çekmece */}
      <aside
        className={`md:hidden fixed top-0 left-0 bottom-0 z-50 w-72 max-w-[85vw] bg-white flex flex-col shadow-xl transition-transform duration-200 ease-out ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="px-6 h-14 flex items-center justify-between border-b border-border shrink-0">
          <Logo size="md" />
          <button
            onClick={() => setOpen(false)}
            className="p-2 rounded-lg hover:bg-bg transition-colors text-text"
            aria-label="Menüyü kapat"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="pt-2" />
        <NavLinks pathname={pathname} badges={badges} />
        <div className="px-6 py-4 border-t border-border shrink-0">
          <p className="text-xs text-text-light truncate">{email}</p>
        </div>
      </aside>
    </>
  );
}
