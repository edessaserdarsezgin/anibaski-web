import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { PAYMENT_SETTINGS_TAG } from "@/lib/paymentSettings";
import { normalizeShippingTiers, normalizeTiers } from "@/lib/paymentCost";

// 0 ≤ x ≤ max, en çok 2 ondalık; değilse null
function amount(v: unknown, max: number): number | null {
  const n = typeof v === "number" ? v : Number(String(v ?? "").trim().replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || n > max || Math.abs(n * 100 - Math.round(n * 100)) > 1e-6) return null;
  return Math.round(n * 100) / 100;
}

export async function PUT(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => null);
  const cardFeeRate = amount(b?.cardFeeRate, 100);
  if (cardFeeRate == null) return NextResponse.json({ error: "Komisyon oranı 0–100 arası olmalı (en çok 2 ondalık)." }, { status: 400 });
  const tiers = normalizeTiers(b?.codFeeTiers);
  if (!tiers) {
    return NextResponse.json({ error: "Kademeler: ücret ve oran 0 veya üstü, oran en çok 100; üst sınırlar farklı olmalı, yalnız bir kademe sınırsız olabilir." }, { status: 400 });
  }
  const shipping = normalizeShippingTiers(b?.shippingCostTiers);
  if (!shipping) {
    return NextResponse.json({ error: "Kargo tarifesi: ücretler 0 veya üstü, üst sınırlar farklı olmalı, yalnız bir kademe sınırsız olabilir." }, { status: 400 });
  }
  const { error } = await admin.supabase.from("payment_settings").upsert({
    id: 1, card_fee_rate: cardFeeRate, cod_fee_tiers: tiers, shipping_cost_tiers: shipping, updated_at: new Date().toISOString(),
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidateTag(PAYMENT_SETTINGS_TAG, "max");
  return NextResponse.json({ ok: true });
}
