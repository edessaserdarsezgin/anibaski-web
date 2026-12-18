import { describe, expect, it } from "vitest";
import { maskCard, paytrDate, paytrFee } from "./status";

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
  it("komisyonu okur (canlı cevap biçimi)", () => {
    expect(paytrFee({ net_tutar: "243.55", kesinti_tutari: "6.25", kesinti_orani: "2.50" })).toEqual({ fee: 6.25, net: 243.55, rate: 2.5 });
    expect(paytrFee({ net_tutar: "243.55", kesinti_tutari: "6.25" })).toEqual({ fee: 6.25, net: 243.55, rate: null });
    expect(paytrFee({})).toBeNull();
    expect(paytrFee({ net_tutar: "", kesinti_tutari: "abc" })).toBeNull();
  });
});
