// lib/ring-builder/showcase/admin-unconfirmed.ts — ค่า seed ที่ "ยังไม่ยืนยัน" จากเจ้าของ (แสดงป้ายในหลังบ้าน ไม่ซ่อน) · pure
// ชื่อชั่วคราว = ชื่อใน 0197 seed ทุกตัวอักษร (ล็อกเป็นค่าคงที่ LEGACY_SEED_NAMES ใน designs.ts ไม่อ่านจาก SAFE_DESIGN_DEFAULTS — โค้ดโหมดปลอดภัยเปลี่ยนเป็นชื่อจริงตามมติ 8 ธ.ค. 69 แล้ว)
//    ชื่อใน DB หลัง 0200 ไม่ตรงค่า seed ⇒ ป้ายหายเอง · ถ้า DB ยังเป็นชื่อ seed เดิม (ยังไม่ apply 0200 / เจ้าของ revert) ป้ายยังขึ้น = ถูกต้อง
//    เม็ดเดี่ยวเจ้าของตั้งแล้วตั้งแต่ก่อนหน้า ไม่อยู่ที่นี่ · ไม่เดาฟิลด์อื่น (ไซซ์/lead/ราคา) ว่ายืนยันแล้วหรือยัง — เติมเมื่อเจ้าของตอบ (Q3)
import { LEGACY_SEED_NAMES } from "./designs";

export const SHOWCASE_UNCONFIRMED_SEED: Readonly<Record<string, { name: string }>> = LEGACY_SEED_NAMES;

/** ชื่อใน DB ยังเท่ากับค่า seed ทุกตัวอักษร = ชื่อชั่วคราว */
export function hasTemporaryName(key: string, nameInDb: string): boolean {
  return Object.hasOwn(SHOWCASE_UNCONFIRMED_SEED, key) && SHOWCASE_UNCONFIRMED_SEED[key].name === nameInDb;
}
