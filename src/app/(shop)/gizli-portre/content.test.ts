import { describe, it, expect } from "vitest";
import { STEPS, vitrinMode, PRICES } from "./content";

describe("Gizli Portre sayfa metinleri", () => {
  it("4 adım; 10–12 tasarım ve kargo anılır, dükkân anılmaz", () => {
    expect(STEPS).toHaveLength(4);
    const text = STEPS.map((s) => `${s.t} ${s.d}`).join(" ");
    expect(text).toContain("10–12");
    expect(text).toContain("kargo");
    expect(text).not.toMatch(/dükkân/i);
    expect(text).toContain("2–3 saat");
    expect(text).toMatch(/onayladığında baskıya/);
  });

  it("aktif ürün yokken WhatsApp moduna düşer", () => {
    expect(vitrinMode(0)).toBe("whatsapp");
    expect(vitrinMode(3)).toBe("products");
  });

  it("fiyat tablosu ürün verisinden türetilir (1.900 / 2.400 / 2.900)", () => {
    expect(PRICES.map(([, p]) => p)).toEqual(["1.900 TL", "2.400 TL", "2.900 TL"]);
  });
});
