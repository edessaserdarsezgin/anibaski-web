import { describe, it, expect } from "vitest";
import { codAvailability } from "./cod";

describe("codAvailability", () => {
  it("genel anahtar açık ve tüm ürünler izinliyse sunulur", () => {
    expect(codAvailability(true, [{ name: "10x15 Baskı", cod_allowed: true }])).toEqual({ available: true });
  });

  it("kolon öncesi kayıt (null) izinli sayılır", () => {
    expect(codAvailability(true, [{ name: "Eski ürün", cod_allowed: null }]).available).toBe(true);
  });

  it("genel anahtar kapalıysa ürüne bakılmaksızın kapanır", () => {
    const r = codAvailability(false, [{ name: "10x15 Baskı", cod_allowed: true }]);
    expect(r).toMatchObject({ available: false, blockedProducts: [] });
  });

  it("izinsiz ürün sepetteyse kapanır ve ürün adını söyler", () => {
    const r = codAvailability(true, [
      { name: "10x15 Baskı", cod_allowed: true },
      { name: "Gizli Portre", cod_allowed: false },
      { name: "Gizli Portre", cod_allowed: false },
    ]);
    expect(r).toMatchObject({ available: false, blockedProducts: ["Gizli Portre"] });
    if (!r.available) expect(r.reason).toContain("Gizli Portre");
  });

  it("boş sepet engel değildir", () => {
    expect(codAvailability(true, []).available).toBe(true);
  });
});
