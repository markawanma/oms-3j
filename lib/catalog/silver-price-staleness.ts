// นับ "รอบดึงราคาเงินที่พลาด" ตามตารางของ Windows Task (scripts/setup-silver-price-task.ps1)
// เปลี่ยนตารางที่นั่น = ต้องเปลี่ยนที่นี่ด้วย
import { bangkokTodayISO } from "@/lib/date";

export const MISSED_ROUNDS_LIMIT = 3; // เตือนเมื่อพลาด "เกิน" ค่านี้
const GRACE_MS = 30 * 60 * 1000; // รอบยังรันไม่เสร็จ ไม่นับว่าพลาด
const DAY_MS = 24 * 60 * 60 * 1000;
const LOOKBACK_DAYS = 31; // เก่ากว่านี้เตือนอยู่แล้ว ไม่ต้องนับต่อ
const WEEKDAY_SLOTS = ["09:00", "16:00", "23:55"];

export function missedRounds(lastUpdate: Date, now: Date = new Date()): number {
  const start = Math.max(lastUpdate.getTime(), now.getTime() - LOOKBACK_DAYS * DAY_MS);
  let missed = 0;
  for (let t = start; ; t += DAY_MS) {
    const day = bangkokTodayISO(new Date(t));
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = อาทิตย์
    const slots = weekday === 0 ? [] : weekday === 6 ? ["09:00"] : WEEKDAY_SLOTS;
    for (const hhmm of slots) {
      const slot = Date.parse(`${day}T${hhmm}:00+07:00`);
      if (slot > lastUpdate.getTime() && slot + GRACE_MS <= now.getTime()) missed++;
    }
    if (day >= bangkokTodayISO(now)) return missed;
  }
}
