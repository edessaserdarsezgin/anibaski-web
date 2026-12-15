import { unstable_noStore as noStore } from "next/cache";
import { createAdminClient } from "@/lib/supabase/server";
import { normalizeSettings } from "@/lib/notify/settings";
import { PageHeader } from "../_shell/ui";
import NotificationSettingsForm from "./NotificationSettingsForm";

export const metadata = { title: "Bildirimler | Admin" };

export default async function BildirimlerPage() {
  noStore();
  const { data } = await createAdminClient()
    .from("notification_settings").select("whatsapp_enabled, channels").eq("id", 1).maybeSingle();
  const settings = normalizeSettings(data);
  const emailReady = !!process.env.RESEND_API_KEY;
  const adminEmail = process.env.ADMIN_EMAIL ?? null;

  return (
    <div className="max-w-3xl">
      <PageHeader title="Bildirimler" meta="Hangi olayda müşteriye ve size hangi kanaldan haber gideceğini seçin." />
      {!emailReady && (
        <p role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          E-posta servisi (Resend) anahtarı tanımlı değil; e-postalar gönderilmez.
        </p>
      )}
      <NotificationSettingsForm initial={settings} adminEmail={adminEmail} />
    </div>
  );
}
