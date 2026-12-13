import { describe, it, expect } from "vitest";
import { creditsNeededFor, creditPrintProblem, CREDIT_PRINT_PRODUCT_ID as C } from "./creditPrint";

const paid = { productId: "p1", unitPrice: 179.9, quantity: 1, uploadedImages: ["a"] };
const credit = (n: number) => ({ productId: C, unitPrice: 0, quantity: 1, uploadedImages: Array.from({ length: n }, (_, i) => `k${i}`) });

describe("creditPrint", () => {
  it("her fotoğraf 1 kredi", () => {
    expect(creditsNeededFor([paid, credit(3), credit(2)])).toBe(5);
    expect(creditsNeededFor([paid])).toBe(0);
  });
  it("kredi baskı yoksa sorun yok", () => {
    expect(creditPrintProblem([paid], 0)).toBeNull();
  });
  it("yalnız kredi baskı → ücretli ürün şart", () => {
    expect(creditPrintProblem([credit(1)], 5)).toMatch(/ücretli/);
  });
  it("bakiye yetmezse hata", () => {
    expect(creditPrintProblem([paid, credit(4)], 3)).toMatch(/4 kredi/);
  });
  it("bakiye yeterli ve ücretli ürün var → geçer", () => {
    expect(creditPrintProblem([paid, credit(3)], 3)).toBeNull();
  });
  it("fotoğrafsız kredi satırı geçersiz", () => {
    expect(creditPrintProblem([paid, credit(0)], 3)).toMatch(/fotoğraf/);
  });
});
