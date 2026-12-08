// lib/ring-builder/showcase/admin-audit.ts — เวลา (เขตเวลาไทยชัดเจน ไม่พึ่ง TZ เครื่อง) + ประโยคประวัติการแก้ไขจาก before/after · pure
// ไม่โชว์ JSON ดิบ · ฟิลด์ที่ไม่รู้จัก = "มีการแก้ฟิลด์ <key>" (ไม่ทิ้ง) · ชื่อแบบ = ชื่อ ณ ตอนนั้นถ้ามีใน after/before ไม่งั้นใช้ key
import { MONTHS_TH } from "../config";
import { formatBaht } from "../util";
import type { ShowcaseAuditEntry } from "./admin-types";

const BKK = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "3 ธ.ค. 69 14:05" — เวลาไทยเสมอ · ค่าไม่ใช่เวลา = "—" */
export function formatThaiDateTimeBkk(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const p = Object.fromEntries(BKK.formatToParts(d).map((x) => [x.type, x.value]));
  const year = (Number(p.year) + 543) % 100;
  return `${Number(p.day)} ${MONTHS_TH[Number(p.month) - 1]} ${String(year).padStart(2, "0")} ${p.hour}:${p.minute}`;
}

const FIELD_LABEL: Record<string, string> = { name: "ชื่อ", short_name: "ชื่อสั้น", price_thb: "ราคา", size_min: "ไซซ์ต่ำสุด", size_max: "ไซซ์สูงสุด", lead_days: "ระยะทำ", is_enabled: "", is_default: "", sort: "ลำดับ" };

const show = (field: string, v: unknown): string => {
  if (field === "price_thb" && typeof v === "number") return formatBaht(v);
  if (field === "lead_days" && typeof v === "number") return `${v} วัน`;
  return typeof v === "string" || typeof v === "number" ? String(v) : "—";
};

/** ประโยคต่อฟิลด์ที่เปลี่ยน ของทุกแบบใน 1 รายการ audit */
export function formatAuditEntry(e: ShowcaseAuditEntry): string[] {
  // seed ที่มี before = migration ปรับค่า (เช่น 0200 เปลี่ยนชื่อ) ไม่ใช่ค่าเริ่มต้นตอนติดตั้ง → แสดงเป็นรายการเปลี่ยน
  if (e.action === "seed" && (e.before === null || e.before === undefined)) return ["ค่าเริ่มต้นจากระบบตอนติดตั้ง (ยังไม่เคยมีใครแก้)"];
  const out: string[] = [];
  const keys = Object.keys(e.after ?? e.before ?? {});
  const nameOf = (k: string): string => {
    const n = e.after?.[k]?.name ?? e.before?.[k]?.name;
    return typeof n === "string" && n !== "" ? n : k;
  };
  for (const k of keys) {
    const b = e.before?.[k] ?? {};
    const a = e.after?.[k] ?? {};
    for (const f of Object.keys(a)) {
      const label = FIELD_LABEL[f];
      if (label === undefined) out.push(`มีการแก้ฟิลด์ ${f} ของ ${nameOf(k)}`);
      else if (f === "name") out.push(`ชื่อ ${show(f, b[f])} → ${show(f, a[f])}`);
      else if (f === "is_enabled") out.push(`${a[f] === true ? "เปิด" : "ปิด"}แบบ ${nameOf(k)}`);
      else if (f === "is_default") out.push(a[f] === true ? `ตั้ง ${nameOf(k)} เป็นแบบเริ่มต้น` : `เลิกเป็นแบบเริ่มต้น: ${nameOf(k)}`);
      else out.push(`${label} ${nameOf(k)} ${show(f, b[f])} → ${show(f, a[f])}`);
    }
  }
  return out.length ? out : ["บันทึกโดยไม่มีรายละเอียด"];
}
