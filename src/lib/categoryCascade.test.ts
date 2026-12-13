import { describe, it, expect } from "vitest";
import { pickProductsToDeactivate } from "./categoryCascade";

describe("pickProductsToDeactivate", () => {
  const inactive = new Set(["kupa"]);

  it("yalnız pasif kategoride olan ürün kapanır", () => {
    expect(pickProductsToDeactivate([{ id: "p1", categoryId: "kupa" }], [], inactive)).toEqual(["p1"]);
  });

  it("ek kategorisi aktifse ürün açık kalır", () => {
    const extras = [{ productId: "p1", categoryId: "hediye" }];
    expect(pickProductsToDeactivate([{ id: "p1", categoryId: "kupa" }], extras, inactive)).toEqual([]);
  });

  it("ana kategorisi aktif, ek kategorisi pasifse açık kalır", () => {
    const extras = [{ productId: "p1", categoryId: "kupa" }];
    expect(pickProductsToDeactivate([{ id: "p1", categoryId: "hediye" }], extras, inactive)).toEqual([]);
  });

  it("tüm kategorileri pasifse kapanır", () => {
    const extras = [{ productId: "p1", categoryId: "magnet" }];
    expect(pickProductsToDeactivate([{ id: "p1", categoryId: "kupa" }], extras, new Set(["kupa", "magnet"]))).toEqual(["p1"]);
  });

  it("kategorisiz ürüne dokunmaz", () => {
    expect(pickProductsToDeactivate([{ id: "p1", categoryId: null }], [], inactive)).toEqual([]);
  });
});
