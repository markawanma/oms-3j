// lib/oem-estimate/form.ts — state ของฟอร์ม → payload ของ API + ข้อความ validation (pure · client-safe)
// กฎมาจาก schema.ts ชุดเดียวกับ route · ห้ามคำนวณเงินหรือคูณคู่ต่างหูที่นี่ (ส่งจำนวนคู่ตามที่กรอก)
import { OEM_INVISIBLE_RE } from "@/lib/text/invisible";
import { DETAIL_MAX, EARRING_MAX_PAIRS, NAME_MAX, type Contact, type EstimateItem } from "./schema";

/** item ที่หน้าลูกค้าส่ง · หน้าเว็บบอกแค่ "มีพลอยฝัง" (gemTier=null, gemCount=0) — schema ฝั่ง server ต้องรับ hasGems */
export type FormItem = EstimateItem & { hasGems: boolean };

// กฎช่องติดต่อชุดเดียวกับ schema.ts (route) — form.test.ts ยืนยันว่าสิ่งที่ผ่านที่นี่ผ่าน parser ของ server
const PHONE_RE = /^\+?[0-9][0-9 -]{7,18}$/;
const LINE_RE = /^[A-Za-z0-9._@-]{2,50}$/;
const EMAIL_RE = /^[^@\s<>,;"]+@[^@\s<>,;"]+\.[^@\s<>,;"]+$/;
const CONTROL_RE = /[\u0000-\u001F\u007F-\u009F]/;
const DETAIL_CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/;
const LONE_SURROGATE_RE = /\p{Cs}/u;
const cleanText = (s: string, max: number, control: RegExp) => [...s].length <= max && !control.test(s) && !LONE_SURROGATE_RE.test(s);

export interface DesignForm {
  key: number;
  kind: EstimateItem["kind"] | "";
  metal: EstimateItem["metal"] | "";
  qty: string;
  weight: string;
  unknownWeight: boolean;
  polish: EstimateItem["polish"];
  plating: NonNullable<EstimateItem["plating"]> | "";
  hasGems: boolean;
  /** ผู้ใช้แก้แบบนี้เองแล้ว (การ์ดด้านบนห้ามเขียนทับ) */
  touched: boolean;
}

export interface ContactForm {
  name: string;
  phone: string;
  lineId: string;
  email: string;
  detail: string;
}

export const EMPTY_CONTACT: ContactForm = { name: "", phone: "", lineId: "", email: "", detail: "" };

export function createDesign(key: number, metal: DesignForm["metal"] = ""): DesignForm {
  return { key, kind: "", metal, qty: "", weight: "", unknownWeight: false, polish: "ปานกลาง", plating: "", hasGems: false, touched: false };
}

export type Errors = Record<string, string>;
export const designFieldId = (key: number, field: string) => `oem-d${key}-${field}`;
export const contactFieldId = (field: string) => `oem-c-${field}`;

/** errors: key = id ของ control (เรียงตามลำดับในฟอร์ม) */
export function validateDesigns(designs: DesignForm[]): { items: FormItem[] | null; errors: Errors } {
  const errors: Errors = {};
  const items: FormItem[] = [];
  for (const d of designs) {
    const fail = (field: string, message: string) => {
      errors[designFieldId(d.key, field)] = message;
    };
    const earring = d.kind === "ต่างหู";
    if (!d.kind) fail("kind", "เลือกประเภทงาน");
    if (!d.metal) fail("metal", "เลือกโลหะ");

    const qtyText = d.qty.trim();
    const qty = Number(qtyText);
    if (!/^\d+$/.test(qtyText) || qty < 1 || qty > (earring ? EARRING_MAX_PAIRS : 10000)) {
      fail("qty", "ใส่จำนวน 1-10,000 (ต่างหู 1-5,000 คู่ มากกว่านี้เขียนในรายละเอียด)");
    }

    let weightG: number | null = null;
    if (!d.unknownWeight) {
      const t = d.weight.trim();
      const w = Number(t);
      if (!/^(\d+(\.\d{1,2})?|\.\d{1,2})$/.test(t) || w < 0.1 || w > 500) fail("weight", 'ใส่น้ำหนัก 0.1-500 กรัม หรือเลือก "ไม่ทราบน้ำหนัก"');
      else weightG = w;
    }

    if (d.kind && d.metal) {
      items.push({ kind: d.kind, metal: d.metal, qty, weightG, polish: d.polish, plating: d.plating || null, gemTier: null, gemCount: 0, hasGems: d.hasGems });
    }
  }
  return { items: Object.keys(errors).length === 0 ? items : null, errors };
}

export function validateContact(c: ContactForm): { contact: Contact | null; errors: Errors } {
  const errors: Errors = {};
  const name = c.name.trim();
  const phone = c.phone.trim();
  const lineId = c.lineId.trim();
  const email = c.email.trim();
  const detail = c.detail.trim();
  if (!name || !cleanText(name, NAME_MAX, CONTROL_RE) || OEM_INVISIBLE_RE.test(name)) errors[contactFieldId("name")] = "ใส่ชื่อของคุณ";
  if (!phone && !lineId) errors[contactFieldId("phone")] = "ใส่เบอร์โทรหรือ LINE ID อย่างน้อย 1 อย่าง";
  if (phone && !PHONE_RE.test(phone)) errors[contactFieldId("phone")] = "ตรวจเบอร์โทรอีกครั้ง";
  if (lineId && !LINE_RE.test(lineId)) errors[contactFieldId("lineId")] = "ตรวจ LINE ID อีกครั้ง";
  if (email && !(cleanText(email, 120, CONTROL_RE) && EMAIL_RE.test(email))) errors[contactFieldId("email")] = "ตรวจอีเมลอีกครั้ง";
  if (detail && !cleanText(detail, DETAIL_MAX, DETAIL_CONTROL_RE)) errors[contactFieldId("detail")] = "เขียนได้ไม่เกิน 500 ตัวอักษร";
  return {
    contact: Object.keys(errors).length === 0 ? { name, phone: phone || null, lineId: lineId || null, email: email || null, detail: detail || null } : null,
    errors,
  };
}

/** UUID v4 — server รับเฉพาะรูปแบบ UUID · LINE/Safari รุ่นเก่าไม่มี randomUUID */
export function newClientKey(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
