import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { buildNavlungoAddressXlsx, buildNavlungoXlsx, navlungoAddressRow, navlungoRow, NAVLUNGO_HEADERS, trTitle, recipientPhone } from "./navlungoExcel";

const dims = { length_cm: 20, width_cm: 15, height_cm: 3, weight_kg: 0.3 };
const base = {
  order: { id: "ebc6ea94-c4b6-40bd-bf9d-005d328ab0f4", total: 249.8, paymentMethod: "credit_card" },
  address: { fullName: " Ayşe Yılmaz ", phone: "0530 123 45 67", address: "Gelendost sk. No:20", city: "ankara", district: "Keçiören", city_code: "06" },
  items: [{ productName: "10x15 Baskı", quantity: 2, dimensions: dims }],
};

describe("Navlungo Excel satırı", () => {
  it("kart siparişi: peşin, kapıda bedel boş, resmî il adı, 10 haneli telefon", () => {
    const r = navlungoRow(base, "a@b.com");
    expect(r.warnings).toEqual([]);
    expect(r.cells.length).toBe(NAVLUNGO_HEADERS.length);
    const [ref, name, email, phone, , city, district, desi, pieces, service, carrier, payType, cod] = r.cells;
    expect([ref, name, email, phone, city, district]).toEqual(["EBC6EA94", "Ayşe Yılmaz", "a@b.com", "5301234567", "Ankara", "Keçiören"]);
    expect(typeof desi).toBe("number");
    expect(pieces).toBe(1);
    expect([service, carrier, payType, cod]).toEqual([2, 10, 0, null]);
  });
  it("kapıda ödeme: nakit (1) ve sipariş tutarı", () => {
    const r = navlungoRow({ ...base, order: { ...base.order, paymentMethod: "cod" } }, null);
    expect(r.cells[11]).toBe(1);
    expect(r.cells[12]).toBe(249.8);
  });
  it("ürün ölçüsü yoksa desi boş kalır ve uyarı döner", () => {
    const r = navlungoRow({ ...base, items: [{ productName: "Kupa", quantity: 1, dimensions: { length_cm: null, width_cm: null, height_cm: null, weight_kg: null } }] }, null);
    expect(r.cells[7]).toBeNull();
    expect(r.warnings.join()).toContain("Kupa");
  });
  it("elle girilen desi ölçü eksikliğini kapatır, 1 koli", () => {
    const r = navlungoRow({ ...base, order: { ...base.order, manualDesi: 2.5 }, items: [{ productName: "Kupa", quantity: 1, dimensions: { length_cm: null, width_cm: null, height_cm: null, weight_kg: null } }] }, null);
    expect(r.warnings).toEqual([]);
    expect([r.cells[7], r.cells[8]]).toEqual([2.5, 1]);
  });
  it("elle desi, ölçüler tamken de hesaplananın yerine geçer", () => {
    expect(navlungoRow({ ...base, order: { ...base.order, manualDesi: 7 } }, null).cells[7]).toBe(7);
  });
  it("sabit hat telefonu uyarı verir", () => {
    expect(navlungoRow({ ...base, address: { ...base.address, phone: "0312 123 45 67" } }, null).warnings.join()).toContain("cep");
  });
  it("xlsx: Posts sayfası, başlık + açıklama satırı + veri 3. satırdan", async () => {
    const zip = await JSZip.loadAsync(await buildNavlungoXlsx([navlungoRow(base, null).cells]));
    expect(await zip.file("xl/workbook.xml")!.async("string")).toContain('name="Posts"');
    const sheet = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    expect(sheet).toContain("Bu satırı silmeyiniz");
    expect(sheet).toContain('<row r="3">');
    expect(sheet).toContain("EBC6EA94");
  });
});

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

describe("kargo telefonu", () => {
  it("adresteki cep öncelikli (teslim alan kişi)", () => {
    expect(recipientPhone("0533 111 22 33", "05301234567")).toBe("0533 111 22 33");
  });
  it("adreste sabit hat varsa profildeki cep kullanılır", () => {
    expect(recipientPhone("03123168189", "05421234567")).toBe("05421234567");
  });
  it("ikisi de cep değilse adresteki kalır (satır uyarı verir)", () => {
    expect(recipientPhone("03123168189", null)).toBe("03123168189");
  });
});
