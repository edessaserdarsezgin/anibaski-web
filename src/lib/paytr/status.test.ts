import { describe, expect, it } from "vitest";
import { maskCard, paytrDate } from "./status";

describe("PayTR durum yardımcıları", () => {
  it("İstanbul saatini ISO'ya çevirir", () => {
    expect(paytrDate("2026-12-16 17:31:40")).toBe("2026-12-16T14:31:40.000Z");
    expect(paytrDate(null)).toBeNull();
    expect(paytrDate("16.12.2026")).toBeNull();
  });
  it("kartı ilk 6 + son 4 olarak maskeler", () => {
    expect(maskCard("53560144AAA3115")).toBe("535601******3115");
    expect(maskCard("455359AAA6747")).toBe("455359******6747");
    expect(maskCard("1234")).toBeNull();
    expect(maskCard("5356014412343115")).toBe("535601******3115");
    expect(maskCard(undefined)).toBeNull();
  });
});
