import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { revalidateTag } from "next/cache";
import { STUDIO_SETTINGS_TAG } from "@/lib/aiStudio";
export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = createAdminClient();
  const { data } = await db.from("studio_settings").select("*").eq("id", 1).single();
  return NextResponse.json(data ?? {
    trial_credits: 1, order_threshold: 750, order_credit_step: 250, order_credit_max: 10, expiry_days: 365, daily_ai_limit: 5, ai_enabled: true,
  });
}

export async function PATCH(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json();
  const db = createAdminClient();
  const { error } = await db.from("studio_settings").upsert({
    id: 1,
    trial_credits: b.signupCredits,
    order_threshold: b.orderThreshold,
    order_credit_step: b.orderCreditStep,
    order_credit_max: b.orderCreditMax,
    expiry_days: b.expiryDays,
    daily_ai_limit: b.dailyAiLimit,
    ai_enabled: b.aiEnabled !== false,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidateTag(STUDIO_SETTINGS_TAG, "max");
  return NextResponse.json({ ok: true });
}
