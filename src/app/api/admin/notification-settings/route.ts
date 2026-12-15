import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { NOTIFICATION_SETTINGS_TAG, normalizeSettings } from "@/lib/notify/settings";

export async function PUT(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json();
  // Bilinmeyen olaylar atılır, eksikler varsayılanla tamamlanır
  const s = normalizeSettings({ whatsapp_enabled: b?.whatsappEnabled === true, channels: b?.channels });
  const { error } = await admin.supabase.from("notification_settings").upsert({
    id: 1, whatsapp_enabled: s.whatsappEnabled, channels: s.channels, updated_at: new Date().toISOString(),
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidateTag(NOTIFICATION_SETTINGS_TAG, "max");
  return NextResponse.json({ ok: true });
}
