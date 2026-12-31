// ขนาดแท่งที่แสดงบนหน้าประวัติราคา — ราคาขายออกเท่านั้น (เจ้าของเคาะ 30 ธ.ค. 69: ไม่แสดงราคารับซื้อย้อนหลัง)
export const SIZES = [
  { key: "b05", column: "bar_0_5_baht", label: "0.5 บาท", vat: "รวม VAT" },
  { key: "b1", column: "bar_1_baht", label: "1 บาท", vat: "รวม VAT" },
  { key: "b3", column: "bar_3_baht", label: "3 บาท", vat: "รวม VAT" },
  { key: "b5", column: "bar_5_baht", label: "5 บาท", vat: "รวม VAT" },
  { key: "b10", column: "bar_10_baht", label: "10 บาท", vat: "รวม VAT" },
  { key: "kg", column: "kilo_sell", label: "1 กิโลกรัม", vat: "ก่อน VAT" },
] as const;

export type SizeKey = (typeof SIZES)[number]["key"];
export type HistoryRow = { date: string } & Record<SizeKey, number | null>;

export const HISTORY_DAYS = 90;

/** ประกอบทีละ field ห้าม spread แถวจาก DB (ตารางมีคอลัมน์ raw / buy ที่ห้ามออกสาธารณะ) */
export function toHistoryRow(raw: Record<string, unknown>): HistoryRow | null {
  const date = raw.as_of_date;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const price = (v: unknown): number | null => {
    const n = typeof v === "string" || typeof v === "number" ? Number(v) : NaN;
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  return {
    date,
    b05: price(raw.bar_0_5_baht),
    b1: price(raw.bar_1_baht),
    b3: price(raw.bar_3_baht),
    b5: price(raw.bar_5_baht),
    b10: price(raw.bar_10_baht),
    kg: price(raw.kilo_sell),
  };
}

/** วันแรกของช่วง (รวมวันนี้ = 90 วัน) ตามเวลาไทย */
export function firstDay(now: Date): string {
  const bangkok = new Date(now.getTime() + 7 * 3600_000);
  bangkok.setUTCDate(bangkok.getUTCDate() - (HISTORY_DAYS - 1));
  return bangkok.toISOString().slice(0, 10);
}

/** ตัดเส้นกราฟเมื่อขาดข้อมูลเกิน 4 วัน (เสาร์-อาทิตย์/วันหยุดสั้นไม่นับ) — ห้ามลากเส้นข้ามช่องว่างจริง */
export const MAX_LINKED_GAP_DAYS = 4;

export function segments(points: { date: string; price: number }[]): { date: string; price: number }[][] {
  const out: { date: string; price: number }[][] = [];
  for (const p of points) {
    const last = out.at(-1)?.at(-1);
    if (last && (Date.parse(p.date) - Date.parse(last.date)) / 86_400_000 <= MAX_LINKED_GAP_DAYS) out.at(-1)!.push(p);
    else out.push([p]);
  }
  return out;
}
