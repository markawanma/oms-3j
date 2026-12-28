import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { analyse, otherShares } from "@/lib/gem-balance/engine";
import { EL } from "@/lib/gem-balance/rank";
import { ElementRadar } from "./ElementRadar";

describe("ElementRadar", () => {
  it("มุมแรกคือธาตุประจำตัว แล้ววนตามลำดับธาตุก่อเกิด", () => {
    render(<ElementRadar me="metal" values={{ wood: 10, fire: 20, earth: 30, metal: 25, water: 15 }} labels={["a", "b", "c", "d", "e"]} />);
    expect(screen.getAllByRole("listitem").map((x) => x.textContent)).toEqual(["a: ธาตุทอง 25% (ธาตุคุณ)", "b: ธาตุน้ำ 15%", "c: ธาตุไม้ 10%", "d: ธาตุไฟ 20%", "e: ธาตุดิน 30%"]);
  });

  it("others รวมได้ 100 และไม่นับก้านฟ้าวันเกิด", () => {
    const r = analyse({ year: "甲子", month: "丙寅", day: "庚辰", hour: "壬午", solarShiftMinutes: 0, nearHourBoundary: false }, "balance", "female");
    for (const v of [r.shares, otherShares(r.pillars)]) expect(EL.reduce((a, e) => a + v[e], 0)).toBe(100);
    expect(otherShares(r.pillars).metal).toBeLessThan(r.shares.metal);
  });
});
