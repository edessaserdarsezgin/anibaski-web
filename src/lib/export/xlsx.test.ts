import { describe, expect, it } from "vitest";
import { buildXlsx, colName, readXlsxHead } from "./xlsx";

describe("xlsx", () => {
  it("sütun adları", () => {
    expect([0, 25, 26, 27, 701].map(colName)).toEqual(["A", "Z", "AA", "AB", "ZZ"]);
  });
  it("yazdığını geri okur (boş hücre korunur)", async () => {
    const file = await buildXlsx("Posts", [["Referans ID", "", "Desi & <not>"], ["Bu satırı silmeyiniz"], ["ABC", 12, null]]);
    const r = await readXlsxHead(file, 2);
    expect(r.sheetName).toBe("Posts");
    expect(r.rows).toEqual([["Referans ID", "", "Desi & <not>"], ["Bu satırı silmeyiniz"]]);
  });
});
