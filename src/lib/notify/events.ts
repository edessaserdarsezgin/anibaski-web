// Bildirim olayları ve kanal kuralı — saf modül (istemci de kullanır). DB okuma: ./settings
export const NOTIFY_EVENTS = {
  // Müşteriye
  order_created: { audience: "customer", label: "Sipariş alındı", hint: "Sipariş numarası, ürünler ve tutar" },
  status_update: { audience: "customer", label: "Sipariş durumu değişti", hint: "Hazırlanıyor, teslim edildi, iptal edildi" },
  shipping_update: { audience: "customer", label: "Kargoya verildi", hint: "Kargo firması ve takip kodu" },
  cancel_requested: { audience: "customer", label: "İptal talebi alındı", hint: "Müşteri iptal istediğinde" },
  cancel_result: { audience: "customer", label: "İptal talebi sonuçlandı", hint: "Onaylandı ya da reddedildi" },
  abandoned_cart: { audience: "customer", label: "Sepet hatırlatması", hint: "Yalnızca pazarlama izni verenlere" },
  refund_done: { audience: "customer", label: "Ücret iade edildi", hint: "İade tutarı; yalnız e-posta", emailOnly: true },
  // Yöneticiye
  admin_new_order: { audience: "admin", label: "Yeni sipariş", hint: "Ürünler, fotoğraflar ve adres" },
  admin_cancel_request: { audience: "admin", label: "İptal talebi", hint: "Müşteri iptal istediğinde" },
  admin_new_review: { audience: "admin", label: "Yeni yorum", hint: "" },
  admin_new_question: { audience: "admin", label: "Yeni soru", hint: "" },
} as const;

export type NotifyEvent = keyof typeof NOTIFY_EVENTS;

/** WhatsApp şablonu olmayan olaylar (n8n akışına dokunmadan yalnız e-posta). */
export function isEmailOnly(event: NotifyEvent): boolean {
  return "emailOnly" in NOTIFY_EVENTS[event];
}
export type Channels = { email: boolean; whatsapp: boolean };
export type NotificationSettings = { whatsappEnabled: boolean; channels: Record<NotifyEvent, Channels> };

/** Varsayılan: her şey e-posta; WhatsApp seçimleri bugünkü davranışla aynı ama ana şalter kapalı. */
export const DEFAULT_CHANNELS: Record<NotifyEvent, Channels> = {
  order_created: { email: true, whatsapp: true },
  status_update: { email: true, whatsapp: true },
  shipping_update: { email: true, whatsapp: true },
  cancel_requested: { email: true, whatsapp: true },
  cancel_result: { email: true, whatsapp: true },
  abandoned_cart: { email: true, whatsapp: true },
  refund_done: { email: true, whatsapp: false },
  admin_new_order: { email: true, whatsapp: false },
  admin_cancel_request: { email: true, whatsapp: true },
  admin_new_review: { email: true, whatsapp: true },
  admin_new_question: { email: true, whatsapp: true },
};

/** DB'deki (eksik/eski) jsonb'yi tam ayara tamamlar; bilinmeyen anahtarları atar. */
export function normalizeSettings(raw: { whatsapp_enabled?: boolean | null; channels?: unknown } | null): NotificationSettings {
  const stored = (raw?.channels && typeof raw.channels === "object" ? raw.channels : {}) as Record<string, Partial<Channels>>;
  const channels = {} as Record<NotifyEvent, Channels>;
  for (const key of Object.keys(NOTIFY_EVENTS) as NotifyEvent[]) {
    const s = stored[key] ?? {};
    channels[key] = {
      email: typeof s.email === "boolean" ? s.email : DEFAULT_CHANNELS[key].email,
      whatsapp: typeof s.whatsapp === "boolean" ? s.whatsapp : DEFAULT_CHANNELS[key].whatsapp,
    };
  }
  return { whatsappEnabled: raw?.whatsapp_enabled === true, channels };
}

/** Bir olay için gerçekten kullanılacak kanallar (ana şalter dahil). */
export function channelsFor(settings: NotificationSettings, event: NotifyEvent): Channels {
  const c = settings.channels[event];
  return { email: c.email, whatsapp: settings.whatsappEnabled && c.whatsapp && !isEmailOnly(event) };
}

