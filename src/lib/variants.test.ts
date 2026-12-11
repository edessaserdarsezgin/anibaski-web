import { describe, it, expect } from "vitest";
import { defaultVariantSelections } from "./variants";

describe("defaultVariantSelections", () => {
  it("her seçenek grubunun ilkini seçili getirir (ölçüsüz sipariş olmasın)", () => {
    const a = { id: "1", label: "40 × 40 cm", value: "40x40", priceAddon: 0 };
    const b = { id: "2", label: "50 × 50 cm", value: "50x50", priceAddon: 500 };
    const k = { id: "3", label: "Mat", value: "mat", priceAddon: 0 };
    expect(defaultVariantSelections([{ type: "Boyut", items: [a, b] }, { type: "Kağıt", items: [k] }]))
      .toEqual({ Boyut: a, "Kağıt": k });
  });

  it("boş grup atlanır, seçenek yoksa boş nesne", () => {
    expect(defaultVariantSelections([{ type: "Boyut", items: [] }])).toEqual({});
    expect(defaultVariantSelections([])).toEqual({});
  });
});
