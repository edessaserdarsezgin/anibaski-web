// src/lib/orderNote.ts — Ürünlerin "sipariş sonrası not"larını (products.order_note) tek metne
// toplar. Kullanan: WhatsApp sipariş mesajı (n8n `orderNote`), admin sipariş e-postası,
// /siparis-tamamlandi sayfası. Not yoksa null → her kanal kendi genel metnini gösterir.

export function collectOrderNotes(notes: (string | null | undefined)[]): string | null {
  const unique = [...new Set(notes.map((n) => n?.trim()).filter((n): n is string => !!n))];
  return unique.length ? unique.join("\n") : null;
}
