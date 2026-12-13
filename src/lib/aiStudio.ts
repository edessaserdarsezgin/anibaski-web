// AI Stüdyo aç/kapa — tek kaynak. Kapalıyken: menü linkleri, /studyo, AI API'leri, rehber/SSS AI bölümleri gizli.
// Krediler (kazanma + 10x15 baskı) AI'dan bağımsız çalışmaya devam eder.
import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/server";
import { CACHE_TTL } from "@/lib/cacheTtl";

export const STUDIO_SETTINGS_TAG = "studio-settings";

export const isAiStudioEnabled = unstable_cache(
  async (): Promise<boolean> => {
    const { data } = await createAdminClient().from("studio_settings").select("ai_enabled").eq("id", 1).single();
    return data?.ai_enabled !== false;
  },
  ["ai-studio-enabled"],
  { tags: [STUDIO_SETTINGS_TAG], revalidate: CACHE_TTL.content },
);
