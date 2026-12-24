import { describe, it, expect } from "vitest";
import { missedRounds, MISSED_ROUNDS_LIMIT } from "./silver-price-staleness";

// 2026-12-10 = พฤหัส · 12 = เสาร์ · 13 = อาทิตย์
const at = (s: string) => new Date(`2026-12-${s}:00+07:00`);
const alerts = (last: string, now: string) => missedRounds(at(last), at(now)) > MISSED_ROUNDS_LIMIT;

describe("missedRounds", () => {
  it("เงียบทั้งอาทิตย์-จันทร์หลังรอบเสาร์ แล้วเตือนวันอังคารเช้า", () => {
    expect(missedRounds(at("12T09:01"), at("13T23:59"))).toBe(0);
    expect(alerts("12T09:01", "15T09:29")).toBe(false);
    expect(alerts("12T09:01", "15T09:30")).toBe(true);
  });
  it("เคสจริง 10 ธ.ค.: ค้างตั้งแต่ 10:06 → เตือนบ่ายวันรุ่งขึ้น", () => {
    expect(alerts("10T10:06", "11T16:29")).toBe(false);
    expect(alerts("10T10:06", "11T16:30")).toBe(true);
  });
  it("รอบที่รันช้า (ข้ามเที่ยงคืน / catch-up) นับว่าทำแล้ว", () => {
    expect(missedRounds(at("11T00:05"), at("11T08:00"))).toBe(0);
    expect(missedRounds(at("10T10:06"), at("10T15:00"))).toBe(0);
  });
  it("ค้างนานมากก็ยังจบและเตือน", () => {
    expect(missedRounds(new Date("2020-01-01T00:00:00Z"), at("24T12:00"))).toBeGreaterThan(MISSED_ROUNDS_LIMIT);
  });
});
