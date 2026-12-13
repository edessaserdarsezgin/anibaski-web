/** Herkese açık yerlerde (yorum, soru) müşteri adını kısaltır: "Ayşe Kaya" → "Ayşe K." */
export function abbreviateName(fullName: string | null | undefined, fallback = "Kullanıcı"): string {
  if (!fullName?.trim()) return fallback;
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toLocaleUpperCase("tr-TR")}.`;
}
