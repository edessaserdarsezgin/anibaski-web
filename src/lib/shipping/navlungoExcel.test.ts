import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { buildNavlungoAddressXlsx, navlungoAddressRow, trTitle } from "./navlungoExcel";

const base = {
  address: { fullName: " Ayşe Yılmaz ", phone: "0530 123 45 67", address: "Gelendost sk. No:20", city: "ankara", district: "Keçiören", city_code: "06" },
};

describe("Navlungo adres satırı", () => {
  it("şablon sırası: ad, +90, 10 hane, e-posta, Türkiye, il (plakadan), ilçe, adres", () => {
    const r = navlungoAddressRow(base.address, "a@b.com");
    expect(r.warnings).toEqual([]);
    expect(r.cells).toEqual(["Ayşe Yılmaz", "+90", "5301234567", "a@b.com", "Türkiye", "Ankara", "Keçiören", "Gelendost sk. No:20"]);
  });
  it("plaka kodu yoksa il adı Türkçe büyük harfle düzeltilir", () => {
    const r = navlungoAddressRow({ ...base.address, city: "ankara", district: "altındağ", city_code: null }, null);
    expect([r.cells[5], r.cells[6]]).toEqual(["Ankara", "Altındağ"]);
  });
  it("Türkçe başlık harfi", () => {
    expect(trTitle("KEÇİÖREN")).toBe("Keçiören");
    expect(trTitle("istanbul")).toBe("İstanbul");
  });
  it("xlsx: Locations sayfası, veri 2. satırdan", async () => {
    const zip = await JSZip.loadAsync(await buildNavlungoAddressXlsx([navlungoAddressRow(base.address, null).cells]));
    expect(await zip.file("xl/workbook.xml")!.async("string")).toContain('name="Locations"');
    const sheet = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    expect(sheet).toContain("Alıcı Adı");
    expect(sheet).toContain('<row r="2">');
    expect(sheet).not.toContain('<row r="3">');
  });
});

