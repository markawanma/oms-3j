// ดูดวงเชิงลึก — ส่วนคำนวณ (กติกา GEM BALANCE รอซินแสตรวจ) · รับ engine เป็นพารามิเตอร์ จึงไม่ดึง lunar เอง
import { ANIMALS, BRANCH_CHARS, STEM_CHARS } from "./copy";
import { LUCK_ROLE, YEAR_NOTE } from "./deep-copy";
import { dailyTopics, type TopicId } from "./topics";
import { EL, RANK, type Element, type Sex } from "./rank";
import type { DayLevel, Reading } from "./engine";

type Engine = typeof import("./engine");

export interface Period {
  y: number;
  m: number;
  gz: string;
  score: number;
  level: DayLevel;
  topics: Record<TopicId, number>;
}

function topicMap(engine: Engine, r: Reading, gz: string, score: number, sex?: Sex) {
  const q = { ...engine.daily(r, 2000, 1, 1), day: gz, score };
  return Object.fromEntries(dailyTopics(engine, r, q, sex).map((t) => [t.id, t.score])) as Record<TopicId, number>;
}

/** 12 เดือนข้างหน้า นับจากเดือนของ from · เสาเดือนอ่านกลางเดือน (เปลี่ยนจริงราววันที่ 4-8) */
export function months(engine: Engine, r: Reading, from: Date, sex?: Sex): Period[] {
  return Array.from({ length: 12 }, (_, i) => {
    const t = new Date(from.getFullYear(), from.getMonth() + i, 1);
    const y = t.getFullYear(), m = t.getMonth() + 1, gz = engine.daily(null, y, m, 15).month;
    const { score, level } = engine.rate(r, gz);
    return { y, m, gz, score, level, topics: topicMap(engine, r, gz, score, sex) };
  });
}

export const moneyPace = (score: number) => (score >= 65 ? "เดินหน้าได้" : score >= 45 ? "ค่อยๆ ไป" : "ตั้งรับ");

export const BEST_TOPICS: [TopicId, string][] = [["work", "การงาน"], ["money", "การเงิน"], ["love", "ความรัก"]];

/** วันเด่น 3 วันต่อเรื่อง จากวันนี้ไปอีก 30 วัน */
export function bestDays(engine: Engine, r: Reading, from: Date, sex?: Sex) {
  const days = Array.from({ length: 30 }, (_, i) => {
    const t = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    const q = engine.daily(r, t.getFullYear(), t.getMonth() + 1, t.getDate());
    return { t, score: q.score!, topics: Object.fromEntries(dailyTopics(engine, r, q, sex).map((x) => [x.id, x.score])) as Record<TopicId, number> };
  });
  return BEST_TOPICS.map(([id, label]) => ({
    id,
    label,
    days: [...days].sort((a, b) => 2 * b.topics[id] - b.score - (2 * a.topics[id] - a.score)).slice(0, 3).sort((a, b) => +a.t - +b.t).map((d) => ({ t: d.t, score: d.topics[id] })),
  }));
}

/** ธาตุที่ใช้แนะนำงาน/สี/เวลา: ธาตุที่หนุน · ดวงสมดุลใช้ธาตุที่ดวงมีน้อยสุด 2 ธาตุ */
export function favourElements(r: Reading): Element[] {
  return r.useful.length ? r.useful : [...EL].sort((a, b) => r.shares[a] - r.shares[b]).slice(0, 2);
}

/** เกณฑ์สุขภาพ (รอบสอง): น้อย ≤8% · มาก ≥35% */
export const elementExtremes = (r: Reading) => ({ low: EL.filter((e) => r.shares[e] <= 8), high: EL.filter((e) => r.shares[e] >= 35) });

const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";
/** ปีชงตามปีนักษัตรเกิด แบบที่คนไทยดูกัน: ตรงข้าม = ชงตรง · ห่าง 0/3/9 ช่อง = ชงร่วม (ไม่มีเปอร์เซ็นต์ที่แต่ละสำนักเห็นตรงกัน) */
export function zodiacClash(bornBranch: string, yearBranch: string): "direct" | "shared" | null {
  const gap = (BRANCHES.indexOf(bornBranch) - BRANCHES.indexOf(yearBranch) + 12) % 12;
  return gap === 6 ? "direct" : gap % 3 === 0 ? "shared" : null;
}
export const ZODIAC_LABEL = { direct: "ชง 100%", shared: "ชงร่วม", none: "ไม่ชง" } as const;
/** กติกา GEM BALANCE (รอซินแสตรวจ): ปีชนเสาปีเกิดและเสาวันเกิด เสาละ 50% */
export const baziClashPct = (hits: number) => hits * 50;

/** พลอยประจำปี (กติกา GEM BALANCE รอซินแสตรวจ): เฉพาะพลอยที่เหมาะกับดวง · ธาตุก้านปีก่อน แล้วธาตุกิ่งปี (กติกาเดียวกับรายวัน) */
export function yearGem(engine: Engine, r: Reading, gz: string) {
  const ok = r.gems.filter((g) => RANK[g.status] <= 1);
  const stem = EL[engine.STEM[gz[0]]], branch = EL[engine.STEM[engine.HIDDEN[gz[1]][0]]];
  return (ok.find((g) => g.element === stem) ?? ok.find((g) => g.element === branch) ?? ok[0]).id;
}

export const SHORT_MONTH = "ม.ค. ก.พ. มี.ค. เม.ย. พ.ค. มิ.ย. ก.ค. ส.ค. ก.ย. ต.ค. พ.ย. ธ.ค.".split(" ");
export const PACE = { support: "หนุน", normal: "ทรงตัว", careful: "ค่อยๆ ไป" } as const;
export const monthName = (p: { y: number; m: number }) => `${SHORT_MONTH[p.m - 1]} ${String(p.y + 543).slice(2)}`;

/** ปีที่กำลังดู: เหลือปีนี้ไม่ถึง 3 เดือน = ปีหน้า */
export const viewYear = (now: Date) => now.getFullYear() + (now.getMonth() >= 9 ? 1 : 0);

export function chongNow(engine: Engine, r: Reading, now = new Date()) {
  const year = viewYear(now);
  return { year, zodiac: zodiacClash(r.pillars.year[1], engine.daily(null, year, 6, 15).year[1]) };
}

export const ZODIAC_LINE = { direct: "ปีตรงข้ามกับปีเกิดของคุณ", shared: "ไม่ได้ชงตรง แต่อยู่ในกลุ่มปีที่ชงร่วม", none: "ปีเกิดของคุณไม่อยู่ในกลุ่มปีชง" } as const;

const palaceNames = (r: Reading, keys: ("year" | "day")[]) =>
  keys.map((k) => (k === "year" ? `ปีนักษัตรเกิดของคุณ (${ANIMALS[BRANCH_CHARS.indexOf(r.pillars.year[1])]})` : "วันเกิดของคุณ (เรือนคู่)")).join("และ");

/** ข้อความ "ปีนี้ชงไหม" ทั้งสองแบบ — หน้ารายปีกับ "ถามบ่อย" ใช้ชุดเดียวกัน */
export function yearReading(engine: Engine, r: Reading, now: Date) {
  const year = viewYear(now);
  const its = year === now.getFullYear() ? "ปีนี้" : `ปี ${year + 543} `; // ปลายปีดูปีหน้า ห้ามเรียกว่า "ปีนี้"
  const gz = engine.daily(null, year, 6, 15).year;
  const yr = engine.rate(r, gz);
  const born = r.pillars.year[1];
  const zodiac = zodiacClash(born, gz[1]);
  return {
    year,
    gz,
    born,
    zodiac,
    clashes: yr.clash.length,
    verdict: ZODIAC_LABEL[zodiac ?? "none"],
    zodiacLine: ZODIAC_LINE[zodiac ?? "none"],
    bazi: yr.clash.length ? `ชง ${baziClashPct(yr.clash.length)}%` : "ไม่ชง",
    baziLine: yr.clash.length ? `${its}ชนกับ${palaceNames(r, yr.clash)}` : `${its}ไม่ชนทั้งปีเกิดและวันเกิดของคุณ`,
    note: yr.clash.length ? YEAR_NOTE.clash : yr.combine.length ? `${its}สมพงษ์กับ${palaceNames(r, yr.combine)} ${YEAR_NOTE.combine}` : YEAR_NOTE[yr.level],
  };
}

/** ธาตุคู่ครองตามปาจื้อ: ชาย = ธาตุทรัพย์ · หญิง = ธาตุงาน */
export const spouseElement = (r: Reading, sex?: Sex): Element | null => (sex ? EL[(EL.indexOf(r.dayMaster.element) + (sex === "male" ? 2 : 3)) % 5] : null);

/** จำนวนช่วงวัยจรที่แสดง */
export const LUCK_SHOWN = 8;
/** ช่วงที่อยู่ตอนนี้ · เด็กที่ยังไม่เข้าช่วงแรก = ช่วงแรกที่จะมาถึง · เลยช่วงสุดท้าย = ช่วงสุดท้าย */
export const mainLuck = <T extends { from: number; to: number }>(luck: T[], year: number): T =>
  luck.find((p) => year >= p.from && year <= p.to) ?? luck.find((p) => p.from > year) ?? luck[luck.length - 1];
export const luckRole = (r: Reading, gz: string) => LUCK_ROLE[(Math.floor(STEM_CHARS.indexOf(gz[0]) / 2) - EL.indexOf(r.dayMaster.element) + 5) % 5];
