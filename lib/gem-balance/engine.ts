// GEM BALANCE reference engine v0.5 — port ตรงตัวจาก docs/.../gem-balance-prototype/engine.js ห้ามเปลี่ยนสูตร (golden test: engine.test.ts)
// Layer A = published BaZi methods · Layer B = GEM BALANCE rules · Layer C = symbolic gem mapping.
// 🔴 ฝั่ง client โหลดไฟล์นี้ด้วย import() เท่านั้น (ดึง lunar-javascript) — import type ได้ตามปกติ
import { Solar } from "lunar-javascript";
import { EL, ENGINE_VERSION, RANK, rankBalanceGems, type Climate, type Element, type GemId, type Goal, type Level, type RankedGem, type Sex } from "./rank";

export const CONFIG = Object.freeze({
  version: ENGINE_VERSION,
  trueSolarTime: true, // longitude + equation of time, for day/hour pillars
  ziSect: 1, // 1 = the day changes at 23:00, 2 = at 00:00
  boundaryMinutes: 15, // warn when this close to an hour-pillar boundary
  dayScore: { careful: [25, 44], normal: [45, 69], support: [70, 95] }, // the label picks the band
});

const STEMS = "甲乙丙丁戊己庚辛壬癸";
export const STEM: Record<string, number> = {};
STEMS.split("").forEach((s, i) => {
  STEM[s] = Math.floor(i / 2);
});
// Hidden stems, main qi first
export const HIDDEN: Record<string, string> = { 子: "癸", 丑: "己癸辛", 寅: "甲丙戊", 卯: "乙", 辰: "戊乙癸", 巳: "丙庚戊",
  午: "丁己", 未: "己丁乙", 申: "庚壬戊", 酉: "辛", 戌: "戊辛丁", 亥: "壬甲" };
const SPLIT: Record<number, number[]> = { 1: [1], 2: [0.7, 0.3], 3: [0.6, 0.3, 0.1] };
// Position weights of the percentage method (source: 8zi.tw)
const W = { year: [8, 8], month: [12, 36], day: [12, 16], hour: [10, 10] } as const;
const PILLARS = ["year", "month", "day", "hour"] as const;

export interface Birth {
  y: number;
  m: number;
  d: number;
  /** undefined = ไม่ทราบเวลาเกิด */
  hh?: number | null;
  mm?: number | null;
  lon: number;
  tz?: number;
  sex?: Sex; // ใช้กับเรื่องความรักเท่านั้น
}
export interface Pillars {
  year: string;
  month: string;
  day: string;
  hour: string | null;
  solarShiftMinutes: number;
  nearHourBoundary: boolean;
}

const MIN = 60000;
function equationOfTime(ms: number): number {
  const d = new Date(ms);
  const n = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5;
  const b = (2 * Math.PI * (n - 81)) / 364;
  return 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
}
function eightChar(ms: number) { // ms holds wall-clock fields as if they were UTC
  const d = new Date(ms);
  const e = Solar.fromYmdHms(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(),
    d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()).getLunar().getEightChar();
  e.setSect(CONFIG.ziSect);
  return e;
}

export function pillars(b: Birth): Pillars {
  const tz = b.tz === undefined ? 7 : b.tz;
  const known = b.hh !== undefined && b.hh !== null;
  const wall = Date.UTC(b.y, b.m - 1, b.d, known ? b.hh! : 12, known ? b.mm || 0 : 0);
  // The library's solar terms are in China time (UTC+8), so year/month must be read at UTC+8.
  const cn = eightChar(wall + (8 - tz) * 60 * MIN);
  const shift = CONFIG.trueSolarTime && known ? (b.lon - tz * 15) * 4 + equationOfTime(wall) : 0;
  const local = eightChar(wall + shift * MIN);
  const minuteOfDay = known ? (((b.hh! * 60 + (b.mm || 0) + shift) % 1440) + 1440) % 1440 : null;
  const toEdge = minuteOfDay === null ? null : Math.min((minuteOfDay + 60) % 120, 120 - ((minuteOfDay + 60) % 120));
  return {
    year: cn.getYear(), month: cn.getMonth(), day: local.getDay(), hour: known ? local.getTime() : null,
    solarShiftMinutes: Math.round(shift), nearHourBoundary: toEdge !== null && toEdge <= CONFIG.boundaryMinutes,
  };
}

export function strength(p: Pillars) {
  const dm = STEM[p.day[0]];
  const helps = (el: number) => el === dm || (el + 1) % 5 === dm; // peer or resource
  const keys = PILLARS.filter((k) => p[k]);
  // Three conditions: used to explain the result and as a cross-check
  const deLing = helps(STEM[HIDDEN[p.month[1]][0]]);
  const deDi = keys.some((k) => HIDDEN[p[k]![1]].split("").some((s) => STEM[s] === dm));
  const deShi = keys.filter((k) => k !== "day").some((k) => helps(STEM[p[k]![0]]));
  const count = [deLing, deDi, deShi].filter(Boolean).length;
  // Weighted share of supporting elements: decides the level (45-55 = balanced)
  let sum = 0, all = 0;
  keys.forEach((k) => {
    const h = HIDDEN[p[k]![1]].split("");
    all += W[k][0] + W[k][1];
    if (helps(STEM[p[k]![0]])) sum += W[k][0];
    h.forEach((s, i) => { if (helps(STEM[s])) sum += W[k][1] * SPLIT[h.length][i]; });
  });
  const pct = (sum / all) * 100;
  const level: Level = pct >= 55 ? "strong" : pct < 45 ? "weak" : "balanced";
  return { deLing, deDi, deShi, pct: Math.round(pct * 10) / 10,
    level, crossCheck: level === "balanced" || (level === "strong") === (count >= 2), special: pct >= 75 || pct < 25 };
}

// Share of each element in the chart, with the same weights as strength().
// Whole numbers that add up to 100. A description of the chart, NOT a list of what to add.
/** skipSelf = ไม่นับก้านฟ้าวันเกิด (ตัวเจ้าของดวง) ใช้กับกราฟบุคลิกภาพ/พรสวรรค์ */
function shares(p: Pillars, skipSelf = false): Record<Element, number> {
  const v = [0, 0, 0, 0, 0];
  PILLARS.filter((k) => p[k]).forEach((k) => {
    const h = HIDDEN[p[k]![1]].split("");
    if (!(skipSelf && k === "day")) v[STEM[p[k]![0]]] += W[k][0];
    h.forEach((s, i) => { v[STEM[s]] += W[k][1] * SPLIT[h.length][i]; });
  });
  const t = v.reduce((a, b) => a + b), x = v.map((n) => (n / t) * 100), out = x.map(Math.floor);
  const left = 100 - out.reduce((a, b) => a + b);
  x.map((n, i) => [n - out[i], i]).sort((a, b) => b[0] - a[0]).slice(0, left).forEach((q) => { out[q[1]] += 1; });
  return Object.fromEntries(EL.map((e, i) => [e, out[i]])) as Record<Element, number>;
}

function climate(p: Pillars): Climate { // simplified seasonal adjustment
  if ("亥子丑".includes(p.month[1])) return "fire";
  if ("巳午未".includes(p.month[1])) return "water";
  return null;
}

/** สัดส่วนธาตุรอบตัวเจ้าของดวง */
export const otherShares = (p: Pillars) => shares(p, true);

/**
 * น้ำหนักรอบตัวแยกตามด้าน (ลำดับ 0-4 = ความสัมพันธ์กับธาตุประจำตัว) และหยินหยาง
 * [หยินหยางเดียวกับก้านฟ้าวันเกิด, ตรงข้าม] · น้ำหนักชุดเดียวกับ otherShares (ยังไม่ปัดเป็นเปอร์เซ็นต์)
 */
export function polaritySplit(p: Pillars): [number, number][] {
  const me = STEMS.indexOf(p.day[0]);
  const out: [number, number][] = [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]];
  const add = (s: string, w: number) => { out[(STEM[s] - STEM[p.day[0]] + 5) % 5][STEMS.indexOf(s) % 2 === me % 2 ? 0 : 1] += w; };
  PILLARS.filter((k) => p[k]).forEach((k) => {
    if (k !== "day") add(p[k]![0], W[k][0]);
    const h = HIDDEN[p[k]![1]].split("");
    h.forEach((s, i) => add(s, W[k][1] * SPLIT[h.length][i]));
  });
  return out;
}

export function analyse(p: Pillars, goal: Goal, sex?: Sex) {
  const dm = STEM[p.day[0]], s = strength(p), cl = climate(p);
  const { useful, goalElement, gems, top } = rankBalanceGems(dm, s.level, cl, goal, sex);
  return { version: CONFIG.version, pillars: p, dayMaster: { stem: p.day[0], element: EL[dm] },
    strength: s, shares: shares(p), climate: cl, useful, avoid: useful.length ? EL.filter((e) => !useful.includes(e)) : [], goalElement, gems, top };
}

export interface Reading extends Omit<ReturnType<typeof analyse>, "strength"> {
  /** ไม่ทราบเวลา = มีแค่ level + special */
  strength: { level: Level; special: boolean } & Partial<ReturnType<typeof strength>>;
  confidence: "high" | "medium" | "low";
  hoursAgree?: number;
  gems: RankedGem[];
}

export function read(b: Birth, goal: Goal): Reading {
  if (b.hh !== undefined && b.hh !== null) {
    const r = analyse(pillars(b), goal, b.sex);
    const confidence = r.strength.special ? "low" : r.pillars.nearHourBoundary || !r.strength.crossCheck ? "medium" : "high";
    return { ...r, confidence };
  }
  // Unknown time: show three pillars, and test all 12 hours to see how far the answer holds.
  const base = pillars(b), byLevel: Partial<Record<Level, ReturnType<typeof analyse>[]>> = {};
  for (let h = 0; h < 12; h++) {
    const stem = STEMS[((STEMS.indexOf(base.day[0]) % 5) * 2 + h) % 10];
    const r = analyse({ ...base, hour: stem + BR[h] }, goal, b.sex);
    (byLevel[r.strength.level] ??= []).push(r);
  }
  const best = Object.values(byLevel).sort((x, y) => y.length - x.length)[0];
  const r = best[0];
  const special = best.some((x) => x.strength.special);
  return {
    ...r,
    pillars: base,
    shares: shares(base), // three known pillars only
    strength: { level: r.strength.level, special },
    hoursAgree: best.length,
    confidence: best.length === 12 && !special ? "medium" : "low",
  };
}

// ---- Daily calendar (GEM BALANCE rule). It never changes the natal result. ----
const BR = "子丑寅卯辰巳午未申酉戌亥";
const clash = (a: string, b: string) => (BR.indexOf(a) + 6) % 12 === BR.indexOf(b); // 六冲
const combine = (a: string, b: string) => (BR.indexOf(a) + BR.indexOf(b)) % 12 === 1; // 六合
const JQ = "立春 惊蛰 清明 立夏 芒种 小暑 立秋 白露 寒露 立冬 大雪 小寒".split(" ");

// Pillars of a calendar date, read at noon in Thailand
function dayInfo(y: number, m: number, d: number) {
  const e = eightChar(Date.UTC(y, m - 1, d, 12)), lunar = Solar.fromYmdHms(y, m, d, 12, 0, 0).getLunar();
  // A 节 changes the month pillar. Library time is UTC+8, shown here in Thai time.
  let term: { name: string; minute: number } | null = null;
  const a = eightChar(Date.UTC(y, m - 1, d, 1)).getMonth(), b = eightChar(Date.UTC(y, m - 1, d + 1, 1)).getMonth();
  if (a !== b) {
    const lo0 = Date.UTC(y, m - 1, d, 1);
    let lo = 0, hi = 1440;
    while (hi - lo > 1) { const c = (lo + hi) >> 1; if (eightChar(lo0 + c * MIN).getMonth() === a) lo = c; else hi = c; }
    term = { name: JQ[(BR.indexOf(b[1]) + 10) % 12], minute: hi };
  }
  return { year: e.getYear(), month: e.getMonth(), day: e.getDay(), lunarMonth: Math.abs(lunar.getMonth()), leap: lunar.getMonth() < 0, lunarDay: lunar.getDay(), term };
}

export type DayLevel = "support" | "normal" | "careful";
export interface Day extends ReturnType<typeof dayInfo> {
  stem: Element;
  branch: Element;
  // ฟิลด์ด้านล่างมีเมื่อมีดวง (natal) เท่านั้น
  clash?: ("year" | "day")[];
  combine?: ("year" | "day")[];
  stemHelps?: boolean;
  branchHelps?: boolean;
  level?: DayLevel;
  score?: number;
  role?: number;
  gem?: GemId;
  gemWhy?: "natal" | "stem" | "branch";
}

// คะแนนของเสาใดเสาหนึ่ง (วัน เดือน ปี หรือวัยจร) เทียบกับดวง
export function rate(natal: Reading, gz: string) {
  const z = gz[1], p = natal.pillars;
  const hit = (f: (a: string, b: string) => boolean) => (["year", "day"] as const).filter((k) => f(z, p[k][1]));
  const clashes = hit(clash), combines = hit(combine);
  const stemHelps = natal.useful.includes(EL[STEM[gz[0]]]), branchHelps = natal.useful.includes(EL[STEM[HIDDEN[z][0]]]);
  const n = Number(stemHelps) + Number(branchHelps);
  const level: DayLevel = clashes.length ? "careful" : n === 2 || (combines.length && (n === 1 || !natal.useful.length)) ? "support" : "normal";
  // Day score (GEM BALANCE rule): the label picks the band, the share of supporting elements picks the place in it.
  // Same day-pillar weights as strength(). A balanced chart has no supporting element, so (owner's rule, not in the
  // prototype) each element counts by how scarce it is in the chart: scarcest = 1, most plentiful = 0.
  const all = Object.values(natal.shares), most = Math.max(...all), least = Math.min(...all);
  const helps = (s: string) => {
    const e = EL[STEM[s]];
    if (natal.useful.length) return natal.useful.includes(e) ? 1 : 0;
    return most === least ? 0.5 : (most - natal.shares[e]) / (most - least);
  };
  const hid = HIDDEN[z].split("");
  const share = (W.day[0] * helps(gz[0]) + W.day[1] * hid.reduce((a, s, i) => a + helps(s) * SPLIT[hid.length][i], 0)) / (W.day[0] + W.day[1]);
  const at = Math.min(1, Math.max(0, share + 0.2 * combines.length - 0.2 * Math.max(0, clashes.length - 1)));
  const [lo, hi] = CONFIG.dayScore[level];
  const score = Math.round(lo + (hi - lo) * at);
  return { clash: clashes, combine: combines, stemHelps, branchHelps, level, score };
}

export function daily(natal: Reading | null, y: number, m: number, d: number): Day { // natal = result of read(), or null for the general calendar
  const info = dayInfo(y, m, d), stem = EL[STEM[info.day[0]]], branch = EL[STEM[HIDDEN[info.day[1]][0]]];
  if (!natal) return { ...info, stem, branch };
  const { clash: clashes, combine: combines, stemHelps, branchHelps, level, score } = rate(natal, info.day);
  const role = (EL.indexOf(stem) - EL.indexOf(natal.dayMaster.element) + 5) % 5; // same numbering as GOAL
  // The day may only reorder gems that already suit the natal chart.
  const ok = natal.gems.filter((g) => RANK[g.status] <= 1);
  const pick = ok.find((g) => g.element === stem) || ok.find((g) => g.element === branch);
  return { ...info, stem, branch, clash: clashes, combine: combines, stemHelps, branchHelps, level, score, role,
    gem: (pick || ok[0]).id, gemWhy: !pick ? "natal" : pick.element === stem ? "stem" : "branch" };
}

// วัยจร 10 ปี (大運) ตามปฏิทินของ lunar-javascript · ไม่ทราบเวลาเกิด = ใช้เที่ยง (ปีเริ่มอาจคลาดได้)
export function luckPillars(b: Birth): { from: number; to: number; gz: string }[] {
  const tz = b.tz === undefined ? 7 : b.tz;
  const wall = Date.UTC(b.y, b.m - 1, b.d, b.hh ?? 12, b.hh === undefined || b.hh === null ? 0 : b.mm || 0);
  return eightChar(wall + (8 - tz) * 60 * MIN)
    .getYun(b.sex === "female" ? 0 : 1)
    .getDaYun()
    .filter((x) => x.getGanZhi())
    .map((x) => ({ from: x.getStartYear(), to: x.getStartYear() + 9, gz: x.getGanZhi() }));
}
