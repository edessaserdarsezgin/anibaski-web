// AI Stüdyo sonuçları — tek kaynak. Sonuç indirilmez; R2'de saklanır, yalnız baskıya aktarılır.
// Kayıt: studio_jobs.result_path (+ result_expires_at). Süresi dolan photo-retention cron'unda silinir.
import { randomUUID } from "crypto";
import { createAdminClient } from "@/lib/supabase/server";
import { uploadToR2, downloadFromR2, deleteFromR2, signR2Images } from "@/lib/r2";

export const STUDIO_RESULT_DAYS = 90;

/** Sonucu R2'ye yükler, anahtarı döner. Yükleme hatası işlemi bozmasın: null döner. */
export async function storeStudioResult(userId: string, image: Buffer): Promise<string | null> {
  const key = `studio/${userId}/${randomUUID()}.webp`;
  try {
    await uploadToR2(key, image, "image/webp");
    return key;
  } catch (e) {
    console.error("[studio-result] R2 yükleme:", e);
    return null;
  }
}

export function studioResultExpiry(): string {
  return new Date(Date.now() + STUDIO_RESULT_DAYS * 86_400_000).toISOString();
}

export type StudioResult = { id: string; tool: string; createdAt: string; expiresAt: string; url: string };

/** Kullanıcının süresi dolmamış sonuçları, en yeni önce (imzalı URL ile). */
export async function listStudioResults(userId: string, limit = 24): Promise<StudioResult[]> {
  const db = createAdminClient();
  const { data } = await db
    .from("studio_jobs")
    .select('id, tool, "createdAt", result_path, result_expires_at')
    .eq("userId", userId)
    .not("result_path", "is", null)
    .gt("result_expires_at", new Date().toISOString())
    .order("createdAt", { ascending: false })
    .limit(limit);
  const rows = data ?? [];
  const urls = await signR2Images(rows.map((r) => r.result_path as string));
  return rows.map((r, i) => ({
    id: r.id, tool: r.tool, createdAt: r.createdAt, expiresAt: r.result_expires_at, url: urls[i],
  }));
}

/**
 * Sonucu baskı akışına kopyalar (sipariş fotoğrafı gibi yeni bir uploads anahtarı).
 * Kopya şart: sipariş fotoğrafları hazırlıkta/teslim+30 günde silinir, galerideki sonuç etkilenmemeli.
 * Dönüş /api/upload ile aynı biçim.
 */
export async function copyStudioResultForPrint(
  userId: string,
  jobId: string,
): Promise<{ url: string; path: string } | null> {
  const db = createAdminClient();
  const { data: job } = await db
    .from("studio_jobs")
    .select("result_path, result_expires_at")
    .eq("id", jobId)
    .eq("userId", userId)
    .maybeSingle();
  if (!job?.result_path || !job.result_expires_at || job.result_expires_at <= new Date().toISOString()) return null;
  const buf = await downloadFromR2(job.result_path);
  if (!buf) return null;
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.webp`;
  await uploadToR2(path, buf, "image/webp");
  const [url] = await signR2Images([path], 60 * 60 * 24 * 7);
  return { url, path };
}

/** Süresi dolan sonuçları R2'den siler, kaydı temizler. Silinen dosya sayısını döner. */
export async function purgeExpiredStudioResults(batch = 200): Promise<number> {
  const db = createAdminClient();
  const { data } = await db
    .from("studio_jobs")
    .select("id, result_path")
    .not("result_path", "is", null)
    .lt("result_expires_at", new Date().toISOString())
    .limit(batch);
  const rows = data ?? [];
  if (!rows.length) return 0;
  await deleteFromR2(rows.map((r) => r.result_path as string));
  await db.from("studio_jobs").update({ result_path: null }).in("id", rows.map((r) => r.id));
  return rows.length;
}
