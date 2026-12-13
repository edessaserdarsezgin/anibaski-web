import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { copyStudioResultForPrint } from "@/lib/studioResults";
import { isRateLimited } from "@/lib/rateLimit";

// AI sonucunu baskı akışına aktar: sonuç sipariş fotoğrafı olarak kopyalanır (/api/upload ile aynı yanıt).
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  if (isRateLimited(`studio-print:${user.id}`, 30, 60_000)) {
    return NextResponse.json({ error: "Çok fazla istek. Lütfen biraz bekleyin." }, { status: 429 });
  }
  const { id } = await params;
  const copied = await copyStudioResultForPrint(user.id, id);
  if (!copied) return NextResponse.json({ error: "Sonuç bulunamadı ya da süresi doldu" }, { status: 404 });
  return NextResponse.json(copied);
}
