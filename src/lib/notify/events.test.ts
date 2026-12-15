import { describe, it, expect } from "vitest";
import { normalizeSettings, channelsFor, DEFAULT_CHANNELS } from "./events";
import { variantText } from "./orderData";

describe("normalizeSettings", () => {
  it("boş kayıt → varsayılanlar, WhatsApp kapalı", () => {
    const s = normalizeSettings(null);
    expect(s.whatsappEnabled).toBe(false);
    expect(s.channels).toEqual(DEFAULT_CHANNELS);
  });
  it("kayıtlı seçimi korur, bilinmeyeni atar, eksiği tamamlar", () => {
    const s = normalizeSettings({ whatsapp_enabled: true, channels: { order_created: { email: false }, uydurma: { email: true } } });
    expect(s.channels.order_created).toEqual({ email: false, whatsapp: true });
    expect("uydurma" in s.channels).toBe(false);
    expect(s.channels.status_update).toEqual(DEFAULT_CHANNELS.status_update);
  });
});

describe("channelsFor", () => {
  it("ana şalter kapalıyken WhatsApp hiç gitmez", () => {
    const s = normalizeSettings({ whatsapp_enabled: false, channels: { order_created: { email: true, whatsapp: true } } });
    expect(channelsFor(s, "order_created")).toEqual({ email: true, whatsapp: false });
  });
  it("ana şalter açıkken olay seçimi geçerli", () => {
    const s = normalizeSettings({ whatsapp_enabled: true, channels: { order_created: { email: false, whatsapp: true } } });
    expect(channelsFor(s, "order_created")).toEqual({ email: false, whatsapp: true });
  });
});

describe("variantText", () => {
  it("etiketli seçenek", () => expect(variantText({ Boyut: { label: "40 × 40 cm", value: "40x40" } })).toBe("Boyut: 40 × 40 cm"));
  it("düz metin seçenek", () => expect(variantText({ Kağıt: "Mat" })).toBe("Kağıt: Mat"));
  it("boş", () => { expect(variantText({})).toBeNull(); expect(variantText(null)).toBeNull(); });
});
