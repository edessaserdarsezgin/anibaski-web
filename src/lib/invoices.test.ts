import { describe, expect, it } from "vitest";
import { matchInvoiceRows, needsInvoice, orderCodesIn, parseInvoiceDate, parseInvoiceNumber } from "./invoices";

describe("parseInvoiceNumber", () => {
  it("boş → null, geçersiz → undefined", () => {
    expect(parseInvoiceNumber("  ")).toBeNull();
    expect(parseInvoiceNumber(null)).toBeNull();
    expect(parseInvoiceNumber(" ABC2026000000001 ")).toBe("ABC2026000000001");
    expect(parseInvoiceNumber("x".repeat(41))).toBeUndefined();
    expect(parseInvoiceNumber(5)).toBeUndefined();
  });
});

describe("orderCodesIn", () => {
  it("8 hex karakterlik kodları bulur, daha uzun hex dizilerini almaz", () => {
    expect(orderCodesIn("#ebc6ea94")).toEqual(["EBC6EA94"]);
    expect(orderCodesIn("Sipariş No: EBC6EA94 / 2")).toEqual(["EBC6EA94"]);
    expect(orderCodesIn("EBC6EA94AB")).toEqual([]);
    expect(orderCodesIn("")).toEqual([]);
  });
});

describe("parseInvoiceDate", () => {
  it("biçimler", () => {
    expect(parseInvoiceDate("19.12.2026")).toBe("2026-12-19");
    expect(parseInvoiceDate("1/2/2026 14:30")).toBe("2026-02-01");
    expect(parseInvoiceDate("2026-12-19T10:00:00")).toBe("2026-12-19");
    expect(parseInvoiceDate("46375")).toBe("2026-12-19"); // Excel seri günü
    expect(parseInvoiceDate("31.02.2026")).toBeNull();
    expect(parseInvoiceDate("dün")).toBeNull();
  });
});

describe("matchInvoiceRows", () => {
  const orders = [
    { id: "ebc6ea94-1111-2222-3333-444444444444", invoiceNumber: null, invoiceDate: null },
    { id: "aceed4a5-1111-2222-3333-444444444444", invoiceNumber: "ABC1", invoiceDate: "2026-12-01" },
    { id: "548e5faf-1111-2222-3333-444444444444", invoiceNumber: "ABC2", invoiceDate: "2026-12-01" },
  ];
  const rows = [
    ["Fatura No", "Tarih", "Açıklama"],
    ["ABC9", "19.12.2026", "Sipariş #EBC6EA94"],
    ["ABC9", "19.12.2026", "Sipariş #EBC6EA94"], // kalem başına ikinci satır
    ["ABC1", "01.12.2026", "ACEED4A5"],
    ["ABC7", "01.12.2026", "548E5FAF"],
    ["ABC8", "", "FFFFFFFF"],
    ["", "", ""],
  ];
  it("eşler, tekrarı/aynıyı/çakışmayı/bulunamayanı ayırır", () => {
    const r = matchInvoiceRows(rows, { orderCol: 2, numberCol: 0, dateCol: 1, startRow: 1 }, orders);
    expect(r.matches).toEqual([{ orderId: orders[0].id, ref: "EBC6EA94", number: "ABC9", date: "2026-12-19" }]);
    expect(r.same).toBe(1);
    expect(r.conflicts).toEqual([{ ref: "548E5FAF", current: "ABC2", incoming: "ABC7" }]);
    expect(r.unmatched).toEqual([{ row: 6, code: "FFFFFFFF", reason: "sipariş bulunamadı" }]);
  });
});

describe("needsInvoice", () => {
  it("iptaller ve faturalılar hariç", () => {
    expect(needsInvoice({ status: "DELIVERED", invoiceDate: null })).toBe(true);
    expect(needsInvoice({ status: "CANCELLED", invoiceDate: null })).toBe(false);
    expect(needsInvoice({ status: "SHIPPED", invoiceDate: "2026-12-19" })).toBe(false);
  });
});
