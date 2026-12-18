import { describe, expect, it } from "vitest";
import { normalizeTemplate, renderTemplate, type ExportTemplate } from "./template";
import { NAVLUNGO_POSTS, SAMPLE_INVOICE } from "./presets";
import { orderVat } from "@/lib/vat";
import type { ExportOrder } from "./fields";

const party = { name: "Ali Veli", phone: "5321234567", address: "Kızılay Mah. 1", city: "Ankara", district: "Çankaya" };
const order = (extra: Partial<ExportOrder> = {}): ExportOrder => ({
  id: "ebc6ea94-1111-2222-3333-444455556666", ref: "EBC6EA94", createdAt: "2026-12-16T21:30:00Z",
  paymentMethod: "credit_card", total: 249.8, shippingFee: 69.9, codFee: 0, discount: 0, email: "a@b.c",
  ship: party, bill: party, phone10: "5321234567", phoneIsMobile: true,
  shipment: { desi: 1.5, parcels: 1 }, shipmentMissing: [],
  vat: orderVat({ items: [{ label: "10x15 Baskı", unitPrice: 89.95, quantity: 2, rate: 20 }], discount: 0, shippingFee: 69.9, codFee: 0, feeRate: 20 }),
  itemsSummary: "2 × 10x15 Baskı", ...extra,
});

describe("Navlungo hazır şablonu", () => {
  it("kart siparişi: ödeme türü 0, kapıda bedel boş, kodlar sayı", () => {
    const { rows, warnings } = renderTemplate(NAVLUNGO_POSTS, [order()]);
    expect(rows).toHaveLength(3);
    expect(rows[2]).toEqual(["EBC6EA94", "Ali Veli", "a@b.c", "5321234567", "Kızılay Mah. 1", "Ankara", "Çankaya", 1.5, 1, 2, 10, 0, null, "AnıBaskı sipariş #EBC6EA94"]);
    expect(warnings).toEqual([]);
  });
  it("kapıda: ödeme türü 1 ve tahsil tutarı; kargo eksikleri ve sabit hat uyarı olur", () => {
    const { rows, warnings } = renderTemplate(NAVLUNGO_POSTS, [order({
      paymentMethod: "cod", shipment: null, shipmentMissing: ["Ürün ölçüsü girilmemiş: Kanvas"], phone10: "3121234567", phoneIsMobile: false,
    })]);
    expect(rows[2].slice(7, 13)).toEqual([null, null, 2, 10, 1, 249.8]);
    expect(warnings[0].messages).toEqual(["Ürün ölçüsü girilmemiş: Kanvas", 'Telefon cep numarası değil: "3121234567"']);
  });
});

describe("fatura şablonu (kalem modu)", () => {
  it("her kalem ve kargo ayrı satır; tutarlar KDV'li/KDV'siz, tarih İstanbul günü", () => {
    const { rows } = renderTemplate(SAMPLE_INVOICE, [order()]);
    expect(rows).toHaveLength(3);
    const [item, cargo] = [rows[1], rows[2]];
    expect(item[1]).toBe("17.12.2026");
    expect(item[3]).toBe("11111111111");
    expect(item.slice(10)).toEqual(["10x15 Baskı", 2, "Adet", 74.96, 20, 29.98, 149.92, 179.9]);
    expect(cargo.slice(10)).toEqual(["Kargo", 1, "Adet", 58.25, 20, 11.65, 58.25, 69.9]);
  });
  it("tutarı 0 sipariş uyarı verir", () => {
    const { warnings } = renderTemplate(SAMPLE_INVOICE, [order({ vat: orderVat({ items: [], discount: 0, shippingFee: 0, codFee: 0, feeRate: 20 }) })]);
    expect(warnings[0].messages).toEqual(["Faturalanacak kalem yok (tutar 0)"]);
  });
});

describe("şablon doğrulama", () => {
  const base = { name: "Test", kind: "invoice", sheetName: "S", rowMode: "order", extraRows: 1, columns: [{ header: "A", extra: ["x", "fazla"], source: "ref" }] };
  it("geçerli şablonu temizler (fazla sabit satır kırpılır)", () => {
    const t = normalizeTemplate(base) as ExportTemplate;
    expect(t.columns[0].extra).toEqual(["x"]);
    expect(t.isActive).toBe(true);
  });
  it("hatalı girişleri reddeder", () => {
    expect(normalizeTemplate({ ...base, name: " " })).toMatch(/adı/);
    expect(normalizeTemplate({ ...base, kind: "x" })).toMatch(/tür/);
    expect(normalizeTemplate({ ...base, sheetName: "a/b" })).toMatch(/Sayfa/);
    expect(normalizeTemplate({ ...base, columns: [] })).toMatch(/sütun/);
    expect(normalizeTemplate({ ...base, columns: [{ header: "A", source: "yok" }] })).toMatch(/kaynağı/);
  });
  it("sabit metinde bilinmeyen yer tutucu olduğu gibi kalır; uzun sayı metin kalır", () => {
    const t = normalizeTemplate({ ...base, extraRows: 0, columns: [
      { header: "N", source: "text", text: "{ref}-{yok}" }, { header: "T", source: "text", text: "05321234567" }, { header: "K", source: "text", text: "12,5" },
    ] }) as ExportTemplate;
    expect(renderTemplate(t, [order()]).rows[1]).toEqual(["EBC6EA94-{yok}", "05321234567", 12.5]);
  });
});
