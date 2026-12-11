import { describe, it, expect } from "vitest";
import { paftaLayout } from "./pafta";

describe("paftaLayout", () => {
  it("12 tasarım → 4×3, her kare baskıya yetmeyecek kadar küçük (≤400 px)", () => {
    const l = paftaLayout(12, 1600);
    expect(l.cols).toBe(4);
    expect(l.rows).toBe(3);
    expect(l.cell).toBeLessThanOrEqual(400);
    expect(l.cells).toHaveLength(12);
  });

  it("10 tasarım → 4 sütun, 3 satır; kareler taşmaz, numaralar 1'den başlar", () => {
    const l = paftaLayout(10, 1600);
    expect(l.cols).toBe(4);
    expect(l.rows).toBe(3);
    expect(l.cells[0].no).toBe(1);
    expect(Math.max(...l.cells.map((c) => c.left + l.cell))).toBeLessThanOrEqual(1600);
  });

  it("az tasarımda daha az sütun (4 → 2×2)", () => {
    const l = paftaLayout(4, 1600);
    expect([l.cols, l.rows]).toEqual([2, 2]);
    expect(l.cell).toBeLessThanOrEqual(400);
  });

  it("tasarım yoksa hata", () => {
    expect(() => paftaLayout(0, 1600)).toThrow();
  });
});
