// Golden test: engine.ts ต้องให้ผลเท่า engine.js ของต้นแบบทุก field (ส่ง lon เดียวกันให้ทั้งสองฝั่ง)
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { CONFIG, analyse, daily, read, type Birth, type Pillars } from "./engine";
import { dayAdvice, gemEffect } from "./copy";
import { PROVINCES } from "./provinces";
import { GOAL, type Goal } from "./rank";

/* eslint-disable @typescript-eslint/no-explicit-any */
const ref: any = createRequire(import.meta.url)("../../docs/3j-jewelry/analytics/gem-balance-prototype/engine.js");
const goals = (Object.keys(GOAL) as Goal[]).filter((g) => g !== "love"); // ต้นแบบไม่มีความรัก มีเทสแยกท้ายไฟล์
const lons = PROVINCES.map((p) => p[1]);
const EAST = Math.max(...lons), WEST = Math.min(...lons);

function cases(): Birth[] {
  const out: Birth[] = [];
  // สุ่มแบบกำหนด seed: 300 วันเกิด กระจายปี/จังหวัด (ทุก 5 = ไม่ทราบเวลา)
  let seed = 7;
  const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 300; i++) {
    const unknown = i % 5 === 0;
    out.push({ y: 1925 + rnd(101), m: 1 + rnd(12), d: 1 + rnd(28), hh: unknown ? undefined : rnd(24), mm: unknown ? null : rnd(60), lon: lons[rnd(lons.length)] });
  }
  for (const lon of [EAST, WEST, 100.52]) {
    // รอบ 23:00 และรอยต่อยาม
    for (const [hh, mm] of [[22, 30], [22, 59], [23, 0], [23, 20], [23, 59], [0, 0], [0, 59], [1, 0], [13, 5], [15, 0]]) out.push({ y: 1990, m: 6, d: 15, hh, mm, lon });
    // หัวต่อเดือนสุริยคติ (节) รวมลี่ชุน
    for (const [m, d] of [[2, 3], [2, 4], [2, 5], [3, 6], [6, 6], [8, 7], [12, 7], [1, 5]]) {
      for (const hh of [0, 10, 16, 23, undefined]) out.push({ y: 1988, m, d, hh, mm: 30, lon });
    }
  }
  out.push({ y: 1925, m: 1, d: 1, hh: 0, mm: 0, lon: WEST }, { y: 2000, m: 2, d: 29, hh: 12, mm: 0, lon: EAST });
  return out;
}

describe("golden: engine.ts == engine.js ต้นแบบ", () => {
  it("config ตรงกัน", () => expect({ ...CONFIG }).toEqual(ref.CONFIG));

  it("read() ทุกเคส × ทุก goal + daily()", () => {
    const list = cases();
    list.forEach((b, i) => {
      for (const goal of goals) expect(read(b, goal), JSON.stringify({ b, goal })).toEqual(ref.read(b, goal));
      const natal = read(b, goals[i % goals.length]), refNatal = ref.read(b, goals[i % goals.length]);
      for (const [y, m, d] of [[2026, 12, 1 + (i % 28)], [2027, 2, 4], [2026, 1 + (i % 12), 6]]) {
        // ดวงสมดุล: คะแนนใช้กติกาเพิ่มที่ต้นแบบไม่มี ส่วนอื่นของวันต้องเท่ากันทุก field
        const got = daily(natal, y, m, d), want = ref.daily(refNatal, y, m, d);
        expect(natal.useful.length ? got : { ...got, score: want.score }, JSON.stringify({ b, y, m, d })).toEqual(want);
      }
    });
  }, 120_000);

  it("daily() ปฏิทินทั่วไปทั้งปี", () => {
    for (let t = Date.UTC(2027, 0, 1); t < Date.UTC(2028, 0, 1); t += 864e5) {
      const d = new Date(t), a = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()] as const;
      expect(daily(null, ...a)).toEqual(ref.daily(null, ...a));
    }
  }, 120_000);

  it("analyse() เสาสังเคราะห์ ครอบ dm × ระดับ × ฤดู × goal ครบ 315 แบบ", () => {
    const S = "甲乙丙丁戊己庚辛壬癸", B = "子丑寅卯辰巳午未申酉戌亥";
    const gz = Array.from({ length: 60 }, (_, i) => S[i % 10] + B[i % 12]);
    const seen = new Set<string>();
    let seed = 11;
    const pick = () => gz[(seed = (seed * 48271) % 2147483647) % 60];
    for (let i = 0; i < 20000 && seen.size < 315; i++) {
      const p: Pillars = { year: pick(), month: pick(), day: pick(), hour: pick(), solarShiftMinutes: 0, nearHourBoundary: false };
      for (const goal of goals) {
        const mine = analyse(p, goal);
        const key = [mine.dayMaster.element, mine.strength.level, mine.climate, goal].join();
        if (seen.has(key)) continue;
        seen.add(key);
        expect(mine).toEqual(ref.analyse(p, goal));
      }
    }
    expect(seen.size).toBe(315);
  });

  it("goal ที่ไม่รู้จัก (รวมชื่อจาก prototype chain) = throw", () => {
    const b = { y: 1990, m: 1, d: 1, hh: 1, mm: 0, lon: 100 };
    for (const g of ["money", "toString", "__proto__"]) expect(() => read(b, g as Goal)).toThrow();
  });
});

describe("ความรัก = ธาตุคู่ครอง", () => {
  const b = { y: 1990, m: 5, d: 15, hh: 10, mm: 30, lon: 98.98 };
  it("ชาย = เหมือนการเงิน · หญิง = เหมือนการงาน (สถานะและธาตุเป้าหมาย)", () => {
    const pick = (r: ReturnType<typeof read>) => [r.goalElement, r.gems.map((g) => [g.id, g.status])];
    const statuses = (r: ReturnType<typeof read>) => Object.fromEntries(r.gems.map((g) => [g.id, g.status]));
    for (const [sex, goal] of [["male", "wealth"], ["female", "career"]] as const) {
      const love = read({ ...b, sex }, "love"), ref_ = read(b, goal);
      expect(pick(love)[0]).toBe(pick(ref_)[0]);
      expect(statuses(love)).toEqual(statuses(ref_));
    }
  });
  it("ไม่ระบุเพศ (ฝั่ง server) = ผลดวงเดิม ไม่เดาเพศ", () => {
    expect(read(b, "love").goalElement).toBeNull();
    expect(read(b, "love").top).toEqual(read(b, "balance").top);
  });
});

describe("ควรทำ/ควรเลี่ยง และผลของพลอยประจำวัน", () => {
  it("ทุกวันมีครบ ทั้งดวงสมดุลและไม่สมดุล", () => {
    for (const y of [1978, 1990]) {
      const r = read({ y, m: y === 1978 ? 8 : 5, d: y === 1978 ? 8 : 15, hh: 10, mm: 30, lon: 98.98 }, "balance");
      for (let d = 1; d <= 28; d++) {
        const q = daily(r, 2027, 1, d), a = dayAdvice(q);
        const e = gemEffect(r, "balance", r.gems.find((g) => g.id === q.gem)!.element, q.level);
        expect(a.ok.length && a.no.length).toBeTruthy();
        expect(e.boost).toBeTruthy();
        expect(e.fix.includes("วันชง")).toBe(q.level === "careful");
      }
    }
  });
});

describe("คะแนนรายวันของดวงสมดุล", () => {
  it("มีหลายค่า และยังอยู่ในช่วงของป้าย", () => {
    const r = read({ y: 1978, m: 8, d: 8, hh: 10, mm: 30, lon: 98.98 }, "balance");
    expect(r.useful).toEqual([]);
    const scores = new Set<number>();
    for (let m = 1; m <= 12; m++) for (let d = 1; d <= 28; d++) {
      const q = daily(r, 2027, m, d);
      const [lo, hi] = CONFIG.dayScore[q.level!];
      expect(q.score).toBeGreaterThanOrEqual(lo);
      expect(q.score).toBeLessThanOrEqual(hi);
      scores.add(q.score!);
    }
    expect(scores.size).toBeGreaterThan(10);
  });
});
