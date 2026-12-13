import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { createClient } from "@/lib/supabase/server";
import { callAuraSpace } from "@/lib/aiUpscale";
import { checkAiAllowance, recordSuccess, recordError } from "@/lib/studioCredits";
import { isRateLimited } from "@/lib/rateLimit";
import { storeStudioResult } from "@/lib/studioResults";
import { isAiStudioEnabled } from "@/lib/aiStudio";

export const maxDuration = 60; // AuraSR ~17-34sn; Vercel Pro gerekir (Hobby 10s'de keser)

const MAX_EDGE = 2000; // büyük girdiyi indir: çıktı maks ~8000px, hız/bellek guard'ı

export async function POST(req: NextRequest) {
  // 1. Auth
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  if (!(await isAiStudioEnabled())) {
    return NextResponse.json({ error: "AI Stüdyo şu an kapalı" }, { status: 403 });
  }

  // 1b. Hız sınırı (kredi yarışını/HF Space hamlelemesini önler)
  if (isRateLimited(`ai-studio:${user.id}`, 15, 60_000)) {
    return NextResponse.json({ error: "Çok fazla istek. Lütfen biraz bekleyin." }, { status: 429 });
  }

  // 2. Kredi + günlük sınır kontrolü
  const allowance = await checkAiAllowance(user.id);
  if (!allowance.ok) {
    return allowance.reason === "daily"
      ? NextResponse.json({ error: "Bugünkü AI kullanım sınırına ulaştın, yarın tekrar dene", code: "daily" }, { status: 429 })
      : NextResponse.json({ error: "Kredin kalmadı", code: "quota" }, { status: 429 });
  }

  // 3. Dosya
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Dosya bulunamadı" }, { status: 400 });
  }
  const inputBuf = Buffer.from(await file.arrayBuffer());

  // 4. EXIF yönünü uygula (.rotate) + büyük girdiyi 2000px'e indir.
  //    .rotate() olmadan dönmüş fotoğraf sonuçta yan/ters çıkıyordu.
  const meta = await sharp(inputBuf).metadata();
  const maxEdge = Math.max(meta.width ?? 0, meta.height ?? 0);
  let pipeline = sharp(inputBuf).rotate();
  if (maxEdge > MAX_EDGE) pipeline = pipeline.resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside" });
  const normalized = await pipeline.jpeg({ quality: 90 }).toBuffer();

  // 5. Upscale + kredi/job kaydı
  try {
    const out = await callAuraSpace(normalized);
    const resultPath = await storeStudioResult(user.id, out);
    const jobId = await recordSuccess(user.id, "upscale", resultPath);
    return new NextResponse(new Uint8Array(out), {
      status: 200,
      headers: { "Content-Type": "image/webp", ...(resultPath && jobId ? { "X-Studio-Job-Id": jobId } : {}) },
    });
  } catch {
    await recordError(user.id, "upscale");
    return NextResponse.json({ error: "Upscale başarısız, tekrar dene" }, { status: 502 });
  }
}
