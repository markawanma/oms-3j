import { describe, expect, it } from "vitest";
import { daily, HIDDEN, read, STEM } from "./engine";
import { dailyTopics } from "./topics";

const T = { STEM, HIDDEN };
const births = [
  { y: 1990, m: 3, d: 15, hh: 10, mm: 30 },
  { y: 2001, m: 5, d: 1, hh: 7, mm: 13 },
  { y: 1978, m: 11, d: 23, hh: 23, mm: 50 },
  { y: 1965, m: 7, d: 8 },
  { y: 1999, m: 1, d: 30, hh: 14, mm: 0 },
];

describe("dailyTopics", () => {
  it("ครอบคะแนนรวม อยู่ในช่วง และไม่เท่ากันหมด ตลอดปี 2027", () => {
    for (const b of births)
      for (const sex of ["male", "female", undefined] as const) {
        const r = read({ ...b, lon: 100.5, sex }, "balance");
        let flat = 0;
        for (let d = 0; d < 365; d++) {
          const t = new Date(2027, 0, 1 + d);
          const q = daily(r, 2027, t.getMonth() + 1, t.getDate());
          const s = dailyTopics(T, r, q, sex).map((x) => x.score);
          expect(s).toHaveLength(6);
          expect(Math.min(...s)).toBeGreaterThanOrEqual(5);
          expect(Math.max(...s)).toBeLessThanOrEqual(99);
          expect(Math.min(...s)).toBeLessThanOrEqual(q.score! + 1);
          expect(Math.max(...s)).toBeGreaterThanOrEqual(q.score! - 1);
          if (new Set(s).size < 3) flat++;
        }
        expect(flat).toBeLessThan(20);
      }
  });
  it("ไม่มีดวง = ไม่มีคะแนนแยกเรื่อง", () => {
    const r = read({ ...births[0], lon: 100.5 }, "balance");
    expect(dailyTopics(T, r, daily(null, 2027, 1, 1))).toEqual([]);
  });
});
