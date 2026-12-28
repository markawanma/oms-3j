// รหัสคำถาม "ถามบ่อย" + ตัวตรวจของการนับ (ไม่ระบุตัวตน) · pure และเล็ก: route/หลังบ้านใช้ได้โดยไม่ดึงคำอ่าน
// 🔴 รายการต้องตรงกับ check ใน migration 0206 (มีเทสต์เทียบ) — เพิ่มคำถาม = ต้องมี migration ใหม่
import { SRC_VALUES, type Src } from "./validate";

export const FAQ_IDS = [
  "day_best", "day_today", "day_months", "day_chong",
  "work_outlook", "money_outlook", "work_career",
  "love_partner", "love_outlook",
  "self_strength", "self_decade",
  "gem_wear", "gem_liked", "gem_colour", "gem_finger", "gem_order",
] as const;
export type FaqId = (typeof FAQ_IDS)[number];

/** คำถามที่แสดง · year = ค.ศ. ของปีที่กำลังดู (ใช้เฉพาะข้อปีชง) */
export function faqQuestion(id: FaqId, year: number): string {
  return id === "day_chong" ? `ปี ${year + 543} ชงไหม ควรทำยังไง` : FAQ_QUESTION[id];
}

/** ชื่อในหน้าหลังบ้าน (ข้อปีชงไม่ใส่เลขปี เพราะยอดรวมข้ามปีได้) */
export const FAQ_QUESTION: Record<FaqId, string> = {
  day_best: "ช่วงนี้วันไหนดีสำหรับฉัน",
  day_today: "วันนี้ควรทำอะไร เลี่ยงอะไร",
  day_months: "12 เดือนข้างหน้า เดือนไหนดี เดือนไหนต้องระวัง",
  day_chong: "ปีนี้ชงไหม ควรทำยังไง",
  work_outlook: "การงานช่วง 12 เดือนข้างหน้าเป็นยังไง",
  money_outlook: "การเงินช่วง 12 เดือนข้างหน้าเป็นยังไง",
  work_career: "อาชีพแบบไหนเหมาะกับฉัน",
  love_partner: "คนแบบไหนเข้ากับฉัน",
  love_outlook: "ความรักช่วง 12 เดือนข้างหน้าเป็นยังไง",
  self_strength: "จุดแข็งของฉันคืออะไร",
  self_decade: "ช่วง 10 ปีนี้เป็นยังไง",
  gem_wear: "ฉันควรใส่พลอยอะไร",
  gem_liked: "ชอบสีอื่นที่ไม่ตรงกับดวง ใส่ได้ไหม",
  gem_colour: "สีมงคลของฉันคือสีอะไร",
  gem_finger: "ใส่แหวนนิ้วไหนดี",
  gem_order: "สั่งทำยังไง",
};

export interface FaqOpen {
  question: FaqId;
  src: Src;
}

export function validateFaq(b: Record<string, unknown>): FaqOpen | null {
  const { question, src } = b;
  if (!(FAQ_IDS as readonly unknown[]).includes(question) || !(SRC_VALUES as readonly unknown[]).includes(src)) return null;
  return { question, src } as FaqOpen;
}
