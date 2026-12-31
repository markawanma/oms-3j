import { describe, expect, it } from "vitest";
import { firstDay, segments, toHistoryRow } from "./sizes";

describe("toHistoryRow", () => {
  it("ส่งออกเฉพาะวันที่กับราคาขายออก — ราคารับซื้อ/raw ไม่หลุด", () => {
    const row = toHistoryRow({ as_of_date: "2026-12-30", bar_1_baht: "943", kilo_sell: 47000, kilo_buy: 45000, buy_per_baht: 686, raw: { a: 1 } });
    expect(row).toEqual({ date: "2026-12-30", b05: null, b1: 943, b3: null, b5: null, b10: null, kg: 47000 });
  });
  it.each([0, -1, "x", "NaN", null])("ราคา %s = null", (v) => expect(toHistoryRow({ as_of_date: "2026-12-30", bar_1_baht: v })?.b1).toBeNull());
  it("วันที่ผิดรูป = ทิ้งแถว", () => expect(toHistoryRow({ as_of_date: null })).toBeNull());
});

describe("firstDay", () => {
  it("นับ 90 วันรวมวันนี้ ตามเวลาไทย", () => {
    expect(firstDay(new Date("2026-12-30T16:59:00Z"))).toBe("2026-10-02");
    expect(firstDay(new Date("2026-12-30T17:01:00Z"))).toBe("2026-10-03");
  });
});

describe("segments", () => {
  it("ต่อข้ามวันหยุดสั้น แต่ตัดเมื่อขาดเกิน 4 วัน", () => {
    const p = (date: string) => ({ date, price: 1 });
    expect(segments([p("2026-12-04"), p("2026-12-07"), p("2026-12-10"), p("2026-12-24")]).map((s) => s.length)).toEqual([3, 1]);
  });
});
