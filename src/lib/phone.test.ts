import { describe, it, expect } from "vitest";
import { toStoredPhone, displayPhone, normalizePhone } from "./phone";

describe("toStoredPhone", () => {
  it.each([
    ["05301234567", "05301234567"],
    ["5301234567", "05301234567"],
    ["+90 530 123 45 67", "05301234567"],
    ["905301234567", "05301234567"],
    ["0 (530) 123-45-67", "05301234567"],
    ["0312 123 45 67", "03121234567"],
  ])("%s → %s", (raw, out) => expect(toStoredPhone(raw)).toBe(out));

  it("geçersizleri reddeder", () => {
    for (const raw of ["", null, "12345", "053012345678", "0012345678", "00905301234567"]) {
      expect(toStoredPhone(raw)).toBeNull();
    }
  });

  it("mobile: sabit hattı reddeder", () => {
    expect(toStoredPhone("03121234567", { mobile: true })).toBeNull();
    expect(toStoredPhone("5301234567", { mobile: true })).toBe("05301234567");
  });

  it("tekillik anahtarı ile uyumlu", () => {
    expect(normalizePhone(toStoredPhone("+905301234567"))).toBe(normalizePhone("05301234567"));
  });
});

describe("displayPhone", () => {
  it("biçimler", () => expect(displayPhone("+905301234567")).toBe("0530 123 45 67"));
  it("tanınmayanı olduğu gibi bırakır", () => expect(displayPhone("123")).toBe("123"));
});
