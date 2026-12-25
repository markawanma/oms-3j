// คะแนนรายวันแยกเรื่อง (กติกา GEM BALANCE รุ่นทดลอง — เปิดดูด้วย ?beta=1) · pure ไม่ import lunar
// ไม่แตะคะแนนรวมของ engine.daily(): แต่ละเรื่องคือคะแนนรวม บวก/ลบส่วนต่าง โดยส่วนต่างเฉลี่ยเป็น 0
import { EL, type Sex } from "./rank";
import type { Day, Reading } from "./engine";

export interface Tables {
  STEM: Record<string, number>;
  HIDDEN: Record<string, string>;
}
export type TopicId = "work" | "money" | "love" | "express" | "learn" | "self";
export interface Topic {
  id: TopicId;
  label: string;
  score: number;
  why: string;
}

const BR = "子丑寅卯辰巳午未申酉戌亥";
const clash = (a: string, b: string) => (BR.indexOf(a) + 6) % 12 === BR.indexOf(b);
const combine = (a: string, b: string) => (BR.indexOf(a) + BR.indexOf(b)) % 12 === 1;
// ดาวดอกท้อ 桃花: ราศีล่างปี/วันเกิดอยู่กลุ่มสามประสานไหน → ราศีดอกท้อของกลุ่มนั้น
const PEACH: [string, string][] = [["申子辰", "酉"], ["寅午戌", "卯"], ["巳酉丑", "午"], ["亥卯未", "子"]];
const isPeach = (day: string, birth: string[]) => PEACH.some(([group, star]) => star === day && birth.some((b) => group.includes(b)));
const SPLIT: Record<number, number[]> = { 1: [1], 2: [0.7, 0.3], 3: [0.6, 0.3, 0.1] };
const TH_EL = ["ไม้", "ไฟ", "ดิน", "ทอง", "น้ำ"];
// role = ธาตุเทียบกับธาตุประจำตัว (0 เพื่อน · 1 แสดงออก · 2 ทรัพย์ · 3 งาน · 4 ผู้หนุน)
const LIST: { id: TopicId; label: string; role: number | null }[] = [
  { id: "work", label: "การงาน", role: 3 },
  { id: "money", label: "การเงิน", role: 2 },
  { id: "love", label: "ความรัก", role: null }, // ตามเพศ: ชาย=ทรัพย์ หญิง=งาน
  { id: "express", label: "การพูดและไอเดีย", role: 1 },
  { id: "learn", label: "เรียนรู้และคนช่วยเหลือ", role: 4 },
  { id: "self", label: "เพื่อนและหุ้นส่วน", role: 0 },
];

export const TOPIC_ROLE = Object.fromEntries(LIST.map((x) => [x.id, x.role])) as Record<TopicId, number | null>;

export function dailyTopics(t: Tables, r: Reading, q: Day, sex?: Sex): Topic[] {
  if (q.score === undefined) return [];
  // สัดส่วนธาตุของวัน น้ำหนักเดียวกับเสาวันใน strength()
  const p = [0, 0, 0, 0, 0];
  p[t.STEM[q.day[0]]] += 12 / 28;
  const hid = t.HIDDEN[q.day[1]].split("");
  hid.forEach((s, i) => { p[t.STEM[s]] += (16 / 28) * SPLIT[hid.length][i]; });
  const all = Object.values(r.shares), most = Math.max(...all), least = Math.min(...all);
  const fitOf = (e: number) => r.useful.length ? (r.useful.includes(EL[e]) ? 1 : -1) : most === least ? 0 : (2 * (most - r.shares[EL[e]])) / (most - least) - 1;
  const dm = EL.indexOf(r.dayMaster.element), day = q.day[1];
  const raw = LIST.map(({ id, label, role }) => {
    const k = role ?? (sex ? (sex === "male" ? 2 : 3) : null);
    let v = 0, why = "";
    if (k !== null) {
      const e = (dm + k) % 5, fit = fitOf(e), th = TH_EL[e];
      const own = p[e], fed = p[(e + 4) % 5], held = p[(e + 3) % 5]; // ตัวเอง · ธาตุที่ให้กำเนิด · ธาตุที่ข่ม
      v = own * (fit >= 0 ? 6 + 30 * fit : 18 * fit) + 14 * fed - 10 * held;
      why = own >= 0.3 ? (fit >= 0 ? `ธาตุ${th}เด่นวันนี้และเข้ากับดวง` : `ธาตุ${th}มาแรงกว่าที่ดวงรับไหว ค่อยๆ ทำ`)
        : held >= 0.4 ? `ธาตุของวันกดธาตุ${th}อยู่`
        : fed >= 0.4 ? `ธาตุของวันช่วยส่งธาตุ${th}` : "ทรงตัว ไม่มีแรงหนุนหรือแรงกดเด่น";
    }
    if (id === "love") {
      // ความรักมีฐานของตัวเอง ไม่งั้นจะเป็นเลขเดียวกับการเงิน(ชาย)/การงาน(หญิง):
      // ครึ่งหนึ่งมาจากธาตุคู่ อีกส่วนมาจากธาตุราศีล่างของวันเทียบกับเรือนคู่ (ราศีล่างวันเกิด)
      const palace = t.STEM[t.HIDDEN[r.pillars.day[1]][0]], today = t.STEM[t.HIDDEN[day][0]];
      const rel = (today - palace + 5) % 5; // 0 ธาตุเดียวกัน · 4 ให้กำเนิด · 3 ข่ม · 1 เรือนคู่ส่งออก · 2 เรือนคู่ข่มวัน
      v = v * 0.5 + [8, -4, 2, -10, 12][rel];
      if (rel === 4) why = "ธาตุของวันหนุนเรือนคู่ บรรยากาศดี";
      else if (rel === 3) why = "ธาตุของวันกดเรือนคู่ ถนอมน้ำใจกัน";
    }
    // เสาที่เกี่ยวกับเรื่องนั้น: ราศีล่างวันเกิด = เรือนคู่ · ราศีล่างเดือนเกิด = เรือนงาน
    const house = id === "love" ? r.pillars.day[1] : id === "work" ? r.pillars.month[1] : null;
    if (house && clash(day, house)) { v -= 15; why = id === "love" ? "วันชงกับเรือนคู่ ใจเย็นไว้" : "วันชงกับเรือนงาน ตรวจทานให้ดี"; }
    else if (house && combine(day, house)) { v += 12; why = id === "love" ? "วันสมพงษ์กับเรือนคู่" : "วันสมพงษ์กับเรือนงาน"; }
    if (id === "love" && isPeach(day, [r.pillars.year[1], r.pillars.day[1]])) { v += 12; if (!clash(day, r.pillars.day[1])) why = "วันดอกท้อ เสน่ห์และเรื่องรักเด่น"; }
    return { id, label, v, why: why || "ทรงตัว" };
  });
  const mean = raw.reduce((a, x) => a + x.v, 0) / raw.length;
  return raw.map(({ id, label, v, why }) => ({ id, label, why, score: Math.min(99, Math.max(5, Math.round(q.score! + v - mean))) }));
}
