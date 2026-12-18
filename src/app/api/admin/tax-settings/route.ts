import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { parseVatRate } from "@/lib/vat";
import { TAX_SETTINGS_TAG } from "@/lib/vatSettings";

export async function PUT(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => null);
  const def = parseVatRate(b?.defaultVatRate);
  const fee = parseVatRate(b?.feeVatRate);
  if (def == null || fee == null) return NextResponse.json({ error: "Oranlar 0 ile 100 arasında olmalı." }, { status: 400 });
  const { error } = await admin.supabase.from("tax_settings").upsert({
    id: 1, default_vat_rate: def, fee_vat_rate: fee, updated_at: new Date().toISOString(),
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidateTag(TAX_SETTINGS_TAG, "max");
  return NextResponse.json({ ok: true });
}
