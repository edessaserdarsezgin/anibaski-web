"use client";

import type { ReactNode } from "react";

export type Milestone = {
  threshold: number;                          // ₺ eşiği
  colorClass: string;                         // dolgu rengi: "bg-primary" / "bg-accent"
  icon: string;                               // emoji: "🚚" / "🎨"
  pending: (remaining: string) => ReactNode;  // "400 ₺ daha al, ..."
  done: string;                               // kısa etiket: "ücretsiz kargo"
};

const fmt = (n: number) => n.toLocaleString("tr-TR");

export default function RewardProgress({
  current,
  milestones,
}: {
  current: number;
  milestones: Milestone[];
}) {
  const list = milestones
    .filter((m) => m.threshold > 0)
    .sort((a, b) => a.threshold - b.threshold);
  if (list.length === 0) return null;

  const max = list[list.length - 1].threshold;
  const fillPct = Math.min(100, (current / max) * 100);
  const nextIdx = list.findIndex((m) => current < m.threshold);
  const allDone = nextIdx === -1;
  const fillColor = allDone ? "bg-green-500" : list[nextIdx].colorClass;

  return (
    <div className="bg-white rounded-2xl border border-border p-4 mb-6">
      {allDone ? (
        <p className="text-sm font-semibold text-green-700 mb-2.5">
          🎉 Tebrikler, {list.map((m) => m.done).join(" + ")} kazandın!
        </p>
      ) : (
        // Kalan her hedef ayrı satır — eşikler çakışınca (ör. kredi ve kargo ikisi de 750 ₺) biri kaybolmasın
        <div className="flex flex-col gap-1 mb-2.5">
          {list.filter((m) => current < m.threshold).map((m, i) => (
            <p key={i} className="text-sm text-text">
              {m.icon} {m.pending(fmt(Math.round((m.threshold - current) * 100) / 100))}
            </p>
          ))}
        </div>
      )}
      <div className="relative h-2 rounded-full bg-bg overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${fillColor}`}
          style={{ width: `${fillPct}%` }}
        />
      </div>
      {new Set(list.map((m) => m.threshold)).size > 1 && (
        <div className="relative h-4 mt-1">
          {[...new Set(list.map((m) => m.threshold))].map((t) => {
            const reached = current >= t;
            const icons = list.filter((m) => m.threshold === t).map((m) => m.icon).join("");
            return (
              <span
                key={t}
                className={`absolute -translate-x-1/2 text-[11px] leading-4 ${
                  reached ? "text-green-600" : "text-text-light"
                }`}
                style={{ left: `${Math.min(100, (t / max) * 100)}%` }}
              >
                {reached ? "✓" : icons}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
