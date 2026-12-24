// วันที่แบบ YYYY-MM-DD ที่ใช้ร่วมกันทั้ง server และ client
import { effectiveDateBangkok } from "@/lib/tiktok/format";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// ต้อง serialize กลับได้สตริงเดิม: JS ยอมรับ "2026-02-30" แล้วเลื่อนเป็นมีนาคม แต่ Postgres ปฏิเสธ
export function isValidDateStr(s: unknown): boolean {
  if (typeof s !== "string" || !DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function bangkokTodayISO(now: Date = new Date()): string {
  return effectiveDateBangkok(now.toISOString());
}
