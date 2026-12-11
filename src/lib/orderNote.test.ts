import { describe, it, expect } from "vitest";
import { collectOrderNotes } from "./orderNote";

describe("collectOrderNotes", () => {
  it("not yoksa null", () => {
    expect(collectOrderNotes([null, undefined, "", "   "])).toBeNull();
  });
  it("boşlukları kırpar, aynı notu bir kez yazar, sırayı korur", () => {
    expect(collectOrderNotes([" A notu ", null, "B notu", "A notu"])).toBe("A notu\nB notu");
  });
});
