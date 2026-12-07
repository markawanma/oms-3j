// QA เพิ่ม (D2 P3 💰) — ขอบ 2 เท่า/ครึ่ง กับราคาคี่ (ไม่มีการปัดเศษใน pre-check) · ช่วง 100–100,000 · ไม่คำนวณเงิน
import { describe, expect, it } from "vitest";
import { bigPriceChanges, toSaveItem, validateRow, type DraftRow } from "./admin-form";

const row = (price: string): DraftRow => ({ key: "a", known: true, name: "ก", shortName: "ก", price, sizeMin: 50, sizeMax: 60, lead: "21", enabled: true, isDefault: true, sort: 10 });
// สูตรเดียวกับ SQL 0197: x > 2*cur or x*2 < cur (จำนวนเต็ม ไม่มีการหาร/ปัด)
const sqlBig = (cur: number, x: number) => x > 2 * cur || x * 2 < cur;

describe("ขอบเปลี่ยนแรง เทียบสูตร SQL ทุกค่ารอบขอบ (ราคาคี่/ขอบช่วง)", () => {
  it.each([100, 101, 333, 889, 890, 50001, 99999, 100000])("ฐาน %d", (cur) => {
    const around = new Set<number>();
    for (const c of [cur * 2, Math.floor(cur / 2), Math.ceil(cur / 2)]) for (let d = -2; d <= 2; d++) around.add(c + d);
    for (const x of around) {
      if (x < 100 || x > 100000) continue;
      const got = bigPriceChanges([row(String(cur))], [row(String(x))]).length > 0;
      expect(got, `${cur} → ${x}`).toBe(x === cur ? false : sqlBig(cur, x));
    }
  });
  it("พิมพ์ 1,780 (มีจุลภาค) เท่ากับ 2 เท่าของ 890 → ไม่ต้องติ๊ก", () => expect(bigPriceChanges([row("890")], [row("1,780")])).toEqual([]));
});

describe("ช่วงราคา = DB (100–100,000 จำนวนเต็ม)", () => {
  it.each(["100", "100000", "100,000"])("ผ่าน %s", (p) => expect(toSaveItem(row(p))).not.toBeNull());
  it.each(["99", "100001", "100,001", "1e9", "1000000000", "1.5", "-1", "", "๑๒๓", "1,000,000,000", "1,00", ",100", "100,", "NaN", "Infinity"])("ไม่ผ่าน %j · ไม่ถึง toSaveItem", (p) => {
    expect(validateRow(row(p)).price).toBeTruthy();
    expect(toSaveItem(row(p))).toBeNull();
  });
  it("ราคาที่ส่งเป็น number เสมอ (ไม่ใช่สตริง) และไม่ผ่านการคูณ/หาร", () => {
    const it2 = toSaveItem(row("1,090"));
    expect(it2?.price_thb).toBe(1090);
    expect(typeof it2?.price_thb).toBe("number");
  });
});
