// lib/ring-builder/showcase/admin-unconfirmed.ts — ค่า seed ที่ "ยังไม่ยืนยัน" จากเจ้าของ (แสดงป้ายในหลังบ้าน ไม่ซ่อน) · pure
// 🔴 ลอกจาก SAFE_DESIGN_DEFAULTS (= ชื่อใน 0197 seed) เฉพาะที่ TODO_OWNER_DESIGN_NAME · เม็ดเดี่ยว = เจ้าของตั้งแล้ว ไม่อยู่ที่นี่
//    ไม่เดาฟิลด์อื่น (ไซซ์/lead/ราคา) ว่ายืนยันแล้วหรือยัง — เติมเมื่อเจ้าของตอบ (Q3) · ป้ายหายเมื่อชื่อใน DB ไม่ตรงค่า seed (เจ้าของแก้แล้วบันทึก)
import { SAFE_DESIGN_DEFAULTS, SHOWCASE_DESIGN_IDS } from "./designs";

export const SHOWCASE_UNCONFIRMED_SEED: Readonly<Record<string, { name: string }>> = Object.fromEntries(
  SHOWCASE_DESIGN_IDS.filter((id) => id !== "solitaire").map((id) => [id, { name: SAFE_DESIGN_DEFAULTS[id].name }]),
);

/** ชื่อใน DB ยังเท่ากับค่า seed ทุกตัวอักษร = ชื่อชั่วคราว */
export function hasTemporaryName(key: string, nameInDb: string): boolean {
  return Object.hasOwn(SHOWCASE_UNCONFIRMED_SEED, key) && SHOWCASE_UNCONFIRMED_SEED[key].name === nameInDb;
}
