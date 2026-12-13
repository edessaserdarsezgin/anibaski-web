// Admin liste sayfalarının ortak parçaları: başlık, tablo kutusu, boş durum, para.
import type { ReactNode } from "react";

export const money = (n: number | string) => `${Number(n).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ₺`;

export function PageHeader({ title, meta, action }: { title: string; meta?: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 mb-6">
      <div>
        <h1 className="font-serif text-3xl text-text">{title}</h1>
        {meta && <p className="mt-1 text-sm text-text-light">{meta}</p>}
      </div>
      {action}
    </header>
  );
}

// Masaüstü tablo kutusu (md ve üstü); mobil kartlar ayrıca verilir
export function TablePanel({ children, empty }: { children: ReactNode; empty?: ReactNode }) {
  return (
    <div className="hidden md:block bg-white rounded-2xl border border-border overflow-hidden">
      {empty ?? <div className="overflow-x-auto">{children}</div>}
    </div>
  );
}

export function Th({ children, align = "left", className = "" }: { children?: ReactNode; align?: "left" | "right" | "center"; className?: string }) {
  const a = align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left";
  return <th scope="col" className={`${a} px-4 py-3 font-semibold first:pl-6 last:pr-6 ${className}`}>{children}</th>;
}

export function EmptyState({ children, card = false }: { children: ReactNode; card?: boolean }) {
  return (
    <p className={`text-sm text-text-light p-6 ${card ? "bg-white rounded-2xl border border-border" : ""}`}>{children}</p>
  );
}
