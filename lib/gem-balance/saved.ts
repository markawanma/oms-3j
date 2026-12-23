// ข้อมูลเกิดที่กรอก / ที่จำไว้ในเครื่อง (localStorage เฉพาะเมื่อติ๊ก "จำข้อมูล") — pure ยกเว้น load/store/wipe
// ค่าจาก localStorage แก้ได้เอง → ตรวจชนิด/ช่วง/whitelist ทุก field แล้วประกอบใหม่ทีละ field
import type { Birth } from "./engine";
import { PROVINCES } from "./provinces";
import { isGoal, type Goal, type Sex } from "./rank";

export const STORAGE_KEY = "gb:v1";
export const FIRST_YEAR = 1925;

export interface Input {
  y: number | null;
  m: number | null;
  d: number | null;
  hh: number | null; // null คู่ = ไม่ทราบเวลา
  mm: number | null;
  pv: string;
  sex?: Sex; // บังคับโดย checkInput · ใช้กับเรื่องความรัก ไม่ถูกส่งออก
}
export interface Person {
  input: Input;
  goal: Goal;
}

const int = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const lonOf = (pv: string) => PROVINCES.find((p) => p[0] === pv)?.[1];

/** "" = ผ่าน */
export function checkInput(i: Input, now = new Date()): string {
  if (i.sex !== "male" && i.sex !== "female") return "กรุณาเลือกเพศ";
  if (!int(i.y, FIRST_YEAR, now.getFullYear()) || !int(i.m, 1, 12) || !int(i.d, 1, 31)) return "กรุณาเลือกวันเกิดให้ครบ";
  const d = new Date(i.y, i.m - 1, i.d);
  if (d.getMonth() !== i.m - 1) return "ไม่มีวันที่นี้ในปฏิทิน กรุณาตรวจวันเกิดอีกครั้ง";
  if (d > now) return "วันเกิดยังมาไม่ถึง กรุณาตรวจอีกครั้ง";
  const unknown = i.hh === null && i.mm === null;
  if (!unknown && !(int(i.hh, 0, 23) && int(i.mm, 0, 59))) return 'กรุณาเลือกเวลาเกิดให้ครบ หรือกด "ไม่ทราบเวลาเกิด"';
  if (lonOf(i.pv) === undefined) return "กรุณาเลือกจังหวัดที่เกิด";
  return "";
}

/** ใช้หลัง checkInput ผ่านแล้วเท่านั้น */
export function toBirth(i: Input): Birth {
  return { y: i.y!, m: i.m!, d: i.d!, hh: i.hh ?? undefined, mm: i.mm, lon: lonOf(i.pv)!, sex: i.sex };
}

export function parseSaved(raw: string | null): Person | null {
  try {
    const s = JSON.parse(raw ?? "null");
    if (!s?.input || !isGoal(s.goal)) return null;
    const { y, m, d, hh, mm, pv, sex } = s.input;
    const input: Input = { y, m, d, hh, mm, pv, sex };
    return checkInput(input) ? null : { input, goal: s.goal };
  } catch {
    return null;
  }
}

// localStorage ถูกปิด (LINE/private) = ใช้งานต่อได้ แค่ไม่จำ
export function loadPerson(): Person | null {
  try {
    return parseSaved(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}
export function storePerson(p: Person, engineVersion: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ input: p.input, goal: p.goal, engineVersion, savedAt: Date.now() }));
  } catch {}
}
export function wipePerson(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {}
}
