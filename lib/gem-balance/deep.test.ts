import { describe, expect, it } from "vitest";
import * as engine from "./engine";
import { bestDays, months } from "./deep";
import { dailyTopics } from "./topics";

const from = new Date(2026, 11, 25);
const birth = { y: 1990, m: 3, d: 15, hh: 10, mm: 30, lon: 98.99, sex: "female" as const };
const r = engine.read(birth, "balance");

describe("deep reading", () => {
  it("12 เดือนต่อเนื่อง คะแนนอยู่ในช่วง และมีครบ 6 เรื่อง", () => {
    const list = months(engine, r, from, "female");
    expect(list).toHaveLength(12);
    expect(list[0]).toMatchObject({ y: 2026, m: 12 });
    expect(list[11]).toMatchObject({ y: 2027, m: 11 });
    for (const p of list) {
      expect(p.score).toBeGreaterThanOrEqual(25);
      expect(p.score).toBeLessThanOrEqual(95);
      expect(Object.keys(p.topics)).toHaveLength(6);
    }
  });
  it("วันเด่น 3 วันต่อเรื่อง ภายใน 30 วัน", () => {
    for (const b of bestDays(engine, r, from, "female")) {
      expect(b.days).toHaveLength(3);
      for (const d of b.days) expect((+d.t - +from) / 864e5).toBeLessThan(30);
    }
  });
  it("ความรักไม่ใช่เลขเดียวกับการงาน/การเงิน", () => {
    for (const sex of ["male", "female"] as const)
      for (const y of [1965, 1978, 1990, 2001]) {
        const x = engine.read({ ...birth, y, sex }, "balance");
        let same = 0;
        for (let d = 0; d < 365; d++) {
          const t = new Date(2027, 0, 1 + d);
          const got = dailyTopics(engine, x, engine.daily(x, 2027, t.getMonth() + 1, t.getDate()), sex);
          const score = (id: string) => got.find((g) => g.id === id)!.score;
          if (score("love") === score(sex === "male" ? "money" : "work")) same++;
        }
        expect(same).toBeLessThan(80);
      }
  });
  it("วัยจรเรียงกันช่วงละ 10 ปี และชาย/หญิงเดินคนละทิศ", () => {
    const f = engine.luckPillars(birth), m = engine.luckPillars({ ...birth, sex: "male" });
    expect(f.length).toBeGreaterThanOrEqual(8);
    f.slice(1).forEach((p, i) => expect(p.from).toBe(f[i].from + 10));
    expect(f[0].gz).not.toBe(m[0].gz);
  });
});
