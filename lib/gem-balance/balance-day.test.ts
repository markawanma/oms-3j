import { describe, expect, it } from "vitest";
import { daily, read } from "./engine";
import { balanceDay } from "./balance-day";

describe("balanceDay", () => {
  it("ดวงสมดุลได้คำแนะนำที่เปลี่ยนตามวัน · ดวงอื่นไม่เปลี่ยนกติกาเดิม", () => {
    let balanced = 0, other = 0;
    for (let y = 1960; y < 2010; y++) {
      const r = read({ y, m: (y % 12) + 1, d: (y % 27) + 1, hh: y % 24, mm: 15, lon: 100.5 }, "balance");
      const got = Array.from({ length: 10 }, (_, i) => balanceDay(r, daily(r, 2027, 1, i + 1)));
      if (r.useful.length) { other++; expect(got.every((x) => x === null)).toBe(true); continue; }
      balanced++;
      expect(new Set(got.map((x) => x!.element)).size).toBeGreaterThan(1);
      expect(new Set(got.map((x) => x!.text)).size).toBeGreaterThan(3);
    }
    expect(balanced).toBeGreaterThan(0);
    expect(other).toBeGreaterThan(0);
  });
});
