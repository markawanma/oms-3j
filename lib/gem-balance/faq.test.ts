import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as engine from "./engine";
import { yearReading } from "./deep";
import { FAQ_BY_CAT, faqAnswer, outlook } from "./faq";
import { FAQ_IDS, faqQuestion, validateFaq } from "./faq-ids";
import { toBirth, type Person } from "./saved";

const person = (y: number, m: number, d: number, hh: number | null, sex: "male" | "female" | undefined = "female"): Person => ({
  input: { y, m, d, hh, mm: hh === null ? null : 30, pv: "เชียงใหม่", sex },
  goal: "balance",
});
const readOf = (p: Person) => engine.read(toBirth(p.input), p.goal);

/** ดวงตัวอย่างที่ครบทุกเคส: แข็ง อ่อน สมดุล มั่นใจต่ำ ไม่ทราบเวลา */
function samples() {
  const found = new Map<string, Person>();
  for (let y = 1950; y <= 2012 && found.size < 5; y++)
    for (let m = 1; m <= 12; m++)
      for (const hh of [9, null]) {
        const p = person(y, m, (y % 27) + 1, hh);
        const r = readOf(p);
        const kinds = [r.strength.level, r.confidence === "low" ? "low" : "", hh === null ? "unknown" : ""];
        for (const k of kinds) if (k && !found.has(k)) found.set(k, p);
      }
  return found;
}
const found = samples();
const DATES = [new Date(2026, 8, 30), new Date(2026, 9, 1), new Date(2026, 11, 28), new Date(2027, 0, 5)];
const text = (a: ReturnType<typeof faqAnswer>) => a.lines.map((l) => `${l.head ?? ""} ${l.text}`).join("\n");

describe("ถามบ่อย: คำตอบ", () => {
  it("มีดวงตัวอย่างครบทุกเคส และหมวดรวมกันครบ 16 ข้อ", () => {
    expect([...found.keys()].sort()).toEqual(["balanced", "low", "strong", "unknown", "weak"]);
    expect(Object.values(FAQ_BY_CAT).flat()).toEqual([...FAQ_IDS]);
    expect(FAQ_IDS).toHaveLength(16);
  });

  it("16 ข้อ x ทุกดวง x ปลายปี/ต้นปี (มีและไม่มีเพศ): ไม่มี undefined/NaN/null และไม่ว่าง", () => {
    for (const base of found.values())
      for (const sex of ["male", "female", undefined] as const) {
        const p: Person = { ...base, input: { ...base.input, sex } };
        const r = readOf(p);
        for (const now of DATES)
          for (const id of FAQ_IDS) {
            const a = faqAnswer(id, { engine, r, person: p, now });
            expect(a.lines.length, id).toBeGreaterThan(0);
            expect(a.lines.length, id).toBeLessThanOrEqual(5);
            for (const l of a.lines) expect(l.text.trim(), id).not.toBe("");
            expect(`${text(a)} ${a.button} ${faqQuestion(id, now.getFullYear())}`, id).not.toMatch(/undefined|NaN|null/);
          }
      }
  });

  it("คำเตือนความมั่นใจต่ำ: ขึ้นเฉพาะคำตอบที่มาจากดวง", () => {
    const p = found.get("low")!, r = readOf(p);
    const warned = FAQ_IDS.filter((id) => faqAnswer(id, { engine, r, person: p, now: DATES[2] }).warn);
    expect(warned).toEqual(FAQ_IDS.filter((id) => id !== "gem_liked" && id !== "gem_finger" && id !== "gem_order"));
    const q = found.get("strong")!;
    expect(FAQ_IDS.some((id) => faqAnswer(id, { engine, r: { ...readOf(q), confidence: "high" }, person: q, now: DATES[2] }).warn)).toBe(false);
  });

  it("ดวงสมดุล: งานและสีบอกว่าเลือกจากธาตุที่มีน้อย", () => {
    const p = found.get("balanced")!, r = readOf(p);
    for (const id of ["work_career", "gem_colour"] as const) expect(text(faqAnswer(id, { engine, r, person: p, now: DATES[2] }))).toContain("ค่อนข้างสมดุล");
  });

  it("ไม่มีเพศ: ความรักไม่ซ่อน ชวนเพิ่มเพศ และปุ่มไปแก้ข้อมูล", () => {
    const p = person(1990, 6, 15, 9, undefined);
    p.input.sex = undefined;
    const r = readOf(p);
    for (const id of ["love_partner", "love_outlook"] as const) {
      const a = faqAnswer(id, { engine, r, person: p, now: DATES[2] });
      expect(a.go).toBe("edit");
      expect(text(a)).toContain("เพิ่มเพศ");
      expect(text(a)).not.toMatch(/\d+%/);
    }
  });

  it("ปีในคำถาม/คำตอบ: ก.ย. = ปีนี้ · ต.ค.-ธ.ค. = ปีหน้า · ม.ค. = ปีนี้", () => {
    const p = found.get("strong")!, r = readOf(p);
    const button = (now: Date) => faqAnswer("day_chong", { engine, r, person: p, now }).button;
    expect(DATES.map(button)).toEqual(["ดูรายละเอียดปี 2569", "ดูรายละเอียดปี 2570", "ดูรายละเอียดปี 2570", "ดูรายละเอียดปี 2570"]);
  });

  it("เดือนไม่เข้าเกณฑ์เลย = มีข้อความเฉพาะ", () => {
    const p = found.get("strong")!, r = readOf(p);
    const flat = { ...engine, rate: (...x: Parameters<typeof engine.rate>) => ({ ...engine.rate(...x), level: "normal" as const }) };
    expect(text(faqAnswer("day_months", { engine: flat, r, person: p, now: DATES[2] }))).toContain("ทรงตัวทุกเดือน");
  });
});

describe("ถามบ่อย: รายการรหัส", () => {
  it("validateFaq รับเฉพาะรหัสและช่องทางในรายการ คืนแค่ 2 field", () => {
    expect(validateFaq({ question: "gem_wear", src: "live", y: 1990, sex: "male" })).toEqual({ question: "gem_wear", src: "live" });
    for (const bad of [{ question: "x", src: "live" }, { question: "gem_wear", src: "tiktok" }, { question: ["gem_wear"], src: "live" }, { src: "live" }])
      expect(validateFaq(bad)).toBeNull();
  });

  it("check ใน migration 0206 (ทั้งตารางและฟังก์ชัน) ตรงกับ FAQ_IDS", () => {
    const sql = readFileSync("supabase/migrations/0206_gem_balance_faq.sql", "utf8");
    const lists = [...sql.matchAll(/(?:question in|p_question not in) \(([^)]*)\)/g)].map((m) => [...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]));
    expect(lists).toHaveLength(2);
    for (const list of lists) expect(list).toEqual([...FAQ_IDS]);
  });
});

describe("คะแนนรายเดือนที่เสมอกัน", () => {
  const list = (scores: number[]) => scores.map((s, i) => ({ y: 2027, m: i + 1, gz: "甲子", score: 50, level: "normal" as const, topics: { work: s } as never }));
  const months = (lines: { head?: string; text: string }[], head: string) => (lines.find((l) => l.head === head)?.text.match(/\(\d+%\)/g) ?? []).length;

  it("เสมอที่ขอบ = แสดงครบ", () => {
    const got = outlook(list([90, 80, 70, 70, 60, 60, 60, 60, 40, 30, 30, 30]), "work");
    expect([months(got, "คะแนนสูงสุด"), months(got, "คะแนนต่ำสุด"), got.length]).toEqual([4, 3, 2]);
  });
  it("สองกลุ่มชนกันที่คะแนนเดียว = เดือนคะแนนนั้นเป็นทรงตัว ไม่อยู่ทั้งสองกลุ่ม", () => {
    const got = outlook(list([80, ...Array(10).fill(60), 40]), "work");
    expect([months(got, "คะแนนสูงสุด"), months(got, "คะแนนต่ำสุด")]).toEqual([1, 1]);
    expect(got[2].text).toBe("เดือนอื่นทรงตัวเท่ากันที่ 60% ครับ");
  });
  it("เท่ากันหมด = ข้อความทรงตัวบรรทัดเดียว", () => {
    expect(outlook(list(Array(12).fill(55)), "work")).toEqual([{ text: "คะแนนทรงตัวเท่ากันทั้ง 12 เดือนที่ 55% ครับ" }]);
  });
});

describe('ปีหน้าไม่เรียกว่า "ปีนี้"', () => {
  it("ต.ค.-ธ.ค. ใช้เลขปี · เดือนอื่นใช้ ปีนี้", () => {
    for (const p of found.values()) {
      const r = readOf(p);
      const late = yearReading(engine, r, new Date(2026, 11, 28)), early = yearReading(engine, r, new Date(2027, 0, 5));
      expect(late.year).toBe(early.year);
      expect(`${late.baziLine} ${late.note}`).not.toContain("ปีนี้");
      expect(late.baziLine).toMatch(/^ปี 2570 (ชนกับ|ไม่ชน)/);
      expect(early.baziLine).toMatch(/^ปีนี้(ชนกับ|ไม่ชน)/);
    }
  });
});
