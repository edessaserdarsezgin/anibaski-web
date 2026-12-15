// Bildirim kanalı ayarları — tek kaynak. Hangi olay hangi kanaldan (e-posta / WhatsApp) gider.
// WhatsApp ana şalteri kapalıyken olay bazlı WhatsApp seçimleri saklanır ama uygulanmaz
// (ban riskinde tek tıkla her şey e-postaya düşer, açınca eski seçimler geri gelir).
import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/server";
import { CACHE_TTL } from "@/lib/cacheTtl";

export const NOTIFICATION_SETTINGS_TAG = "notification-settings";

export * from "./events";
import { normalizeSettings, type NotificationSettings } from "./events";

export const getNotificationSettings = unstable_cache(
  async (): Promise<NotificationSettings> => {
    const { data } = await createAdminClient()
      .from("notification_settings").select("whatsapp_enabled, channels").eq("id", 1).maybeSingle();
    return normalizeSettings(data);
  },
  ["notification-settings"],
  { tags: [NOTIFICATION_SETTINGS_TAG], revalidate: CACHE_TTL.content },
);
