import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { listStudioResults } from "@/lib/studioResults";

// "Önceki sonuçlarım" — süresi dolmamış AI sonuçları (imzalı URL, yalnız görüntüleme).
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  return NextResponse.json(await listStudioResults(user.id));
}
