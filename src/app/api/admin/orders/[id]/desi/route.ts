import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { MANUAL_DESI_MAX, parseManualDesi } from "@/lib/shipping/desi";

// Siparişe elle kargo desisi (toplam). Boş gönderilirse kaldırılır → ürün ölçüsünden hesaplanan geçerli olur.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const { desi } = await req.json().catch(() => ({ desi: undefined }));
  const value = parseManualDesi(desi);
  if (value === undefined) {
    return NextResponse.json({ error: `Desi 0'dan büyük, en fazla ${MANUAL_DESI_MAX} ve en çok 2 ondalık olmalı` }, { status: 400 });
  }

  const { error } = await createAdminClient().from("orders").update({ manual_desi: value }).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, desi: value });
}
