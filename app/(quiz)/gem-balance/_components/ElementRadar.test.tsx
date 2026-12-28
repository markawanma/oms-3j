import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { analyse, otherShares, polaritySplit } from "@/lib/gem-balance/engine";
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

describe("polaritySplit", () => {
  const P = { solarShiftMinutes: 0, nearHourBoundary: false };
  const sum = (x: number[]) => x.reduce((a, b) => a + b, 0);
  // ดวงที่มีแต่ก้านฟ้าปีต่างกัน: ส่วนต่างของน้ำหนักบอกว่าก้านฟ้านั้นลงช่องไหน
  const where = (day: string, stem: string) => {
    const at = (y: string) => polaritySplit({ ...P, year: y + "子", month: "丙寅", day, hour: null });
    const a = at(stem), b = at("甲");
    return a.flatMap((v, i) => v.map((n, j) => (n - b[i][j] > 0 ? `${i}${j}` : ""))).filter(Boolean);
  };

  it("ดูหยินหยางเทียบกับก้านฟ้าวันเกิด ทั้งคนวันหยางและวันหยิน", () => {
    // วัน 庚 (ทอง หยาง): 丙 ธาตุที่คุมเรา หยางเหมือนกัน · 丁 ตรงข้าม
    expect(where("庚辰", "丙")).toEqual(["30"]);
    expect(where("庚辰", "丁")).toEqual(["31"]);
    // วัน 丁 (ไฟ หยิน): 己 ธาตุที่เราสร้าง หยินเหมือนกัน · 戊 ตรงข้าม
    expect(where("丁丑", "己")).toEqual(["10"]);
    expect(where("丁丑", "戊")).toEqual(["11"]);
  });

  it("ผลรวมสองแบบของแต่ละด้านตรงกับกราฟ", () => {
    const p = { ...P, year: "甲子", month: "丙寅", day: "庚辰", hour: "壬午" };
    const split = polaritySplit(p), total = sum(split.map(sum)), shares = otherShares(p);
    const me = EL.indexOf("metal");
    split.forEach((v, i) => expect(Math.abs((sum(v) / total) * 100 - shares[EL[(me + i) % 5]])).toBeLessThan(1));
  });
});
