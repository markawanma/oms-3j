import { describe, expect, it } from "vitest";
import { daily } from "@/lib/gem-balance/engine";
import { GEMS } from "@/lib/gem-balance/rank";
import { dayGem } from "./Calendar";

describe("dayGem", () => {
  it("ปฏิทินทั่วไป: ได้พลอยธาตุเดียวกับราศีบนของวันทุกวันตลอดปี", () => {
    for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 864e5) {
      const d = new Date(t);
      const q = daily(null, d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
      const gem = GEMS.find((g) => g.id === dayGem(q))!;
      expect(gem.element).toBe(q.stem);
      if (q.stem === "fire") expect(gem.id).toBe(q.day[0] === "丙" ? "garnet" : "amethyst");
    }
  });
  it("มีดวง: ใช้พลอยที่ engine เลือกให้", () => {
    expect(dayGem({ ...daily(null, 2026, 1, 1), gem: "citrine" })).toBe("citrine");
  });
});
